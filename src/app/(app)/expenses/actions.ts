"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Approve an expense. The database refuses if it is over the tenant's receipt
 *  threshold with no receipt attached — that rule lives in a trigger, not here,
 *  so it holds however the row is written. */
export async function decideExpense(id: string, approve: boolean, reason?: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { error } = await supabase
    .from("expenses")
    .update(
      approve
        ? { status: "approved", approved_by: user?.id, approved_at: new Date().toISOString() }
        : { status: "rejected", rejection_reason: reason ?? "Rejected" },
    )
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/expenses");
  revalidatePath("/");
  return { ok: true };
}
