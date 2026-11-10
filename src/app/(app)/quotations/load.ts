import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isoDate } from "@/lib/format";
import { blankLine, DEFAULT_EXTRA_TERMS, DEFAULT_TERMS, type QuoteDraft } from "@/lib/quote-document";
import type { QuoteClient } from "./document";

function asStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item));
}

export async function quoteContext(id?: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [{ data: tenant }, { data: profile }, { data: clients }, quote, lines] = await Promise.all([
    supabase.from("tenants").select("name, country, tax_rate, tax_label").single(),
    user
      ? supabase.from("profiles").select("full_name, phone, email").eq("id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("customers").select("id, name, legal_name, phone, email").is("deleted_at", null).order("name"),
    id
      ? supabase.from("quotations").select("*").eq("id", id).is("deleted_at", null).maybeSingle()
      : Promise.resolve({ data: null }),
    id
      ? supabase.from("quotation_lines").select("description, quantity, duration, unit_price, sort_order").eq("quote_id", id).order("sort_order")
      : Promise.resolve({ data: [] }),
  ]);

  if (!tenant) notFound();
  if (id && !quote.data) notFound();

  const stored = quote.data;
  const saved = Boolean(stored?.from_name || stored?.subject || asStrings(stored?.terms).length);
  const storedLines = lines.data ?? [];

  const draft: QuoteDraft = {
    id: stored?.id,
    quoteNo: stored?.quote_no ?? null,
    subject: stored?.subject ?? "",
    issuedOn: stored?.issued_on ?? isoDate(),
    site: stored?.site ?? stored?.destination ?? "",
    validityNote: stored?.validity_note ?? "",
    customerId: stored?.customer_id ?? "",
    fromName: stored?.from_name ?? profile?.full_name ?? "",
    fromTel: stored?.from_tel ?? profile?.phone ?? "",
    fromMob: stored?.from_mob ?? "",
    fromEmail: stored?.from_email ?? profile?.email ?? user?.email ?? "",
    toCompany: stored?.to_company ?? "",
    toAttention: stored?.to_attention ?? "",
    toTel: stored?.to_tel ?? "",
    toEmail: stored?.to_email ?? "",
    showDhafra: stored?.show_dhafra ?? false,
    showMobDemob: stored?.show_mob_demob ?? false,
    signatory: stored?.signatory ?? profile?.full_name ?? "",
    terms: saved ? asStrings(stored?.terms) : DEFAULT_TERMS,
    extraTerms: saved ? asStrings(stored?.extra_terms) : DEFAULT_EXTRA_TERMS,
    lines: storedLines.length
      ? storedLines.map((line) => ({
          description: line.description,
          quantity: String(line.quantity),
          duration: line.duration ?? "",
          rate: String(line.unit_price),
        }))
      : [blankLine()],
  };

  return {
    company: tenant.name,
    country: tenant.country,
    taxRate: Number(tenant.tax_rate),
    taxLabel: tenant.tax_label,
    clients: (clients ?? []) as QuoteClient[],
    draft,
  };
}
