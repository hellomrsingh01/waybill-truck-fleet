"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ok, fail, type ActionResult } from "@/lib/action-result";

/** Approving a bill is what posts it to the ledger — Dr the cost, Dr recoverable
 *  tax, Cr payables. A bill dated inside a closed month is refused there, not here. */
export async function decideBill(id: string, approve: boolean, reason?: string): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    const { error } = await supabase
      .from("supplier_bills")
      .update(
        approve
          ? { status: "approved", approved_by: user?.id, approved_at: new Date().toISOString() }
          : { status: "rejected", rejection_reason: reason ?? "Rejected" },
      )
      .eq("id", id);
    if (error) throw error;

    revalidatePath("/bills");
    revalidatePath("/journal");
    revalidatePath("/financial-reports");
    return ok(undefined, approve ? "Approved and posted to the ledger" : "Rejected");
  } catch (e) {
    return fail(e);
  }
}
