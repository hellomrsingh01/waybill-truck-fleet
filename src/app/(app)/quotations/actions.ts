"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { lineAmount, type QuoteDraft } from "@/lib/quote-document";

function text(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function daysFrom(issued: string, note: string): string {
  const match = note.match(/(\d+)\s*day/i);
  const days = match ? Number(match[1]) : 14;
  const [year, month, day] = issued.split("-").map(Number);
  if (!year || !month || !day) return issued;
  const date = new Date(Date.UTC(year, month - 1, day + (Number.isFinite(days) ? days : 14)));
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function saveQuotation(draft: QuoteDraft): Promise<ActionResult<{ id: string; quoteNo: string }>> {
  if (!draft.customerId) return fail("Select a client");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.issuedOn)) return fail("Enter the date");

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return fail("Not signed in");
    const { data: me } = await supabase.from("profiles").select("tenant_id, role").eq("id", user.id).maybeSingle();
    if (!me) return fail("Not signed in");
    if (me.role === "accountant") return fail("You can view quotations, but you cannot change them");
    const { data: tenant } = await supabase.from("tenants").select("tax_rate").eq("id", me.tenant_id).single();
    const rate = Number(tenant?.tax_rate ?? 0);

    const lines = draft.lines
      .map((line, index) => {
        const amount = lineAmount(line);
        return {
          sort_order: index,
          description: line.description.trim() || "Service",
          quantity: Number(line.quantity) || 0,
          duration: text(line.duration),
          unit_price: Number(line.rate) || 0,
          amount,
        };
      })
      .filter((line) => line.description !== "Service" || line.amount !== 0 || line.duration);

    const subtotal = Math.round(lines.reduce((sum, line) => sum + line.amount, 0) * 100) / 100;
    const tax = Math.round(subtotal * rate) / 100;
    const total = Math.round((subtotal + tax) * 100) / 100;
    const first = lines[0]?.description ?? null;

    const sheet = {
      customer_id: draft.customerId,
      issued_on: draft.issuedOn,
      valid_until: daysFrom(draft.issuedOn, draft.validityNote),
      subject: text(draft.subject),
      site: text(draft.site),
      destination: text(draft.site),
      validity_note: text(draft.validityNote),
      cargo_type: first,
      from_name: text(draft.fromName),
      from_tel: text(draft.fromTel),
      from_mob: text(draft.fromMob),
      from_email: text(draft.fromEmail),
      to_company: text(draft.toCompany),
      to_attention: text(draft.toAttention),
      to_tel: text(draft.toTel),
      to_email: text(draft.toEmail),
      show_dhafra: draft.showDhafra,
      show_mob_demob: draft.showMobDemob,
      signatory: text(draft.signatory),
      terms: draft.terms.map((term) => term.trim()).filter(Boolean),
      extra_terms: draft.extraTerms.map((term) => term.trim()).filter(Boolean),
      subtotal,
      tax_amount: tax,
      total,
    };

    let id = draft.id;
    let quoteNo = draft.quoteNo;

    if (id) {
      const { error } = await supabase.from("quotations").update(sheet).eq("id", id);
      if (error) throw error;
      const { error: cleared } = await supabase.from("quotation_lines").delete().eq("quote_id", id);
      if (cleared) throw cleared;
    } else {
      const { count } = await supabase.from("quotations").select("id", { count: "exact", head: true });
      const stamp = draft.issuedOn.slice(0, 7).replace("-", "");
      quoteNo = `QT-${stamp}-${String((count ?? 0) + 1).padStart(4, "0")}`;
      const { data, error } = await supabase
        .from("quotations")
        .insert({ ...sheet, tenant_id: me.tenant_id, quote_no: quoteNo, status: "draft" })
        .select("id")
        .single();
      if (error) throw error;
      id = data.id;
    }

    if (lines.length) {
      const { error } = await supabase.from("quotation_lines").insert(
        lines.map((line) => ({ ...line, tenant_id: me.tenant_id, quote_id: id! })),
      );
      if (error) throw error;
    }

    revalidatePath("/quotations");
    revalidatePath(`/quotations/${id}`);
    return ok({ id: id!, quoteNo: quoteNo ?? "" }, "Quotation saved");
  } catch (error) {
    return fail(error);
  }
}
