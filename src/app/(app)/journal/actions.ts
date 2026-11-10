"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ok, fail, type ActionResult } from "@/lib/action-result";
import { canWriteBooks } from "@/lib/roles";

export type DraftLine = {
  code: string;
  debit: string;
  credit: string;
  memo?: string;
};

/** Post a manual journal entry. The balance check lives in a database trigger
 *  as well as here — the UI check is a courtesy, the trigger is the rule. */
export async function createJournalEntry(input: {
  entry_date: string;
  memo: string;
  reference?: string;
  lines: DraftLine[];
}): Promise<ActionResult<{ id: string }>> {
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
    if (!canWriteBooks(profile.role)) return fail("Only accounts can post to the journal");

    const lines = input.lines
      .filter((l) => l.code && (Number(l.debit) > 0 || Number(l.credit) > 0))
      .map((l) => ({
        code: l.code,
        debit: Number(l.debit) || 0,
        credit: Number(l.credit) || 0,
        memo: l.memo ?? null,
      }));

    if (lines.length < 2) return fail("An entry needs at least two lines");

    const debits = lines.reduce((a, l) => a + l.debit, 0);
    const credits = lines.reduce((a, l) => a + l.credit, 0);
    if (Math.round((debits - credits) * 100) !== 0) {
      return fail(
        `Entry does not balance — debits ${debits.toFixed(2)}, credits ${credits.toFixed(2)}`,
      );
    }

    const { data, error } = await supabase.rpc("post_entry", {
      p_tenant: profile.tenant_id,
      p_date: input.entry_date,
      p_source: "manual",
      p_memo: input.memo,
      p_lines: lines,
      p_ref: input.reference || undefined,
    });
    if (error) throw error;

    revalidatePath("/journal");
    revalidatePath("/accounting");
    revalidatePath("/financial-reports");
    return ok({ id: data as string }, "Entry posted");
  } catch (e) {
    return fail(e);
  }
}

/** A posted entry is never edited. It is reversed, and the reversal stands
 *  beside it in the ledger. */
export async function reverseJournalEntry(id: string, reason: string): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return fail("Not signed in");
    const { data: me } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (!canWriteBooks(me?.role)) return fail("Only accounts can post to the journal");
    const { error } = await supabase.rpc("reverse_entry", { p_entry: id, p_reason: reason });
    if (error) throw error;
    revalidatePath("/journal");
    revalidatePath("/accounting");
    revalidatePath("/financial-reports");
    return ok(undefined, "Reversed. Both entries stay in the ledger.");
  } catch (e) {
    return fail(e);
  }
}
