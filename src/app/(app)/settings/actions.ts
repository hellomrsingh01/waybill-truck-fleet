"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ok, fail, type ActionResult } from "@/lib/action-result";

/** Only a partner may change the company's settings — the tax rate and the
 *  receipt threshold both move money, so they sit behind the same wall as the
 *  ledger. Row level security enforces it; this is the friendly message. */
export async function updateTenant(values: Record<string, unknown>): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return fail("Not signed in");
    const { data: profile } = await supabase
      .from("profiles")
      .select("tenant_id, role")
      .eq("id", user.id)
      .single();
    if (!profile) return fail("Could not resolve your company");
    if (!["owner", "partner"].includes(profile.role)) {
      return fail("Only a partner can change company settings");
    }

    const num = (v: unknown) => (v === "" || v == null ? null : Number(v));

    const { error } = await supabase
      .from("tenants")
      .update({
        name: String(values.name ?? ""),
        legal_name: values.legal_name ? String(values.legal_name) : null,
        trade_licence: values.trade_licence ? String(values.trade_licence) : null,
        tax_number: values.tax_number ? String(values.tax_number) : null,
        tax_label: String(values.tax_label ?? "VAT"),
        tax_rate: num(values.tax_rate) ?? 0,
        base_currency: String(values.base_currency ?? "AED"),
        country: String(values.country ?? "AE"),
        timezone: String(values.timezone ?? "Asia/Dubai"),
        receipt_threshold: num(values.receipt_threshold) ?? 0,
        detention_free_hours: num(values.detention_free_hours) ?? 0,
        vehicle_limit: num(values.vehicle_limit) ?? 5,
      })
      .eq("id", profile.tenant_id);
    if (error) throw error;

    revalidatePath("/settings");
    revalidatePath("/");
    return ok(undefined, "Company settings saved");
  } catch (e) {
    return fail(e);
  }
}
