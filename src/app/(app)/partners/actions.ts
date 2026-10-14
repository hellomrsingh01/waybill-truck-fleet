"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function submitPeriod(year: number, month: number) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .single();
  if (!profile) return { error: "Could not resolve your company" };

  const { error } = await supabase.rpc("submit_period_for_approval", {
    p_tenant: profile.tenant_id,
    p_year: year,
    p_month: month,
  });
  if (error) return { error: error.message };
  revalidatePath("/partners");
  return { ok: true };
}

export async function approvePeriod(periodId: string, approve: boolean, comment?: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_period", {
    p_period: periodId,
    p_approve: approve,
    p_comment: comment ?? undefined,
  });
  if (error) return { error: error.message };
  revalidatePath("/partners");
  return { ok: true };
}
