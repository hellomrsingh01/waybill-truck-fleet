"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ok, fail, type ActionResult } from "@/lib/action-result";
import { TRIP_FILES } from "@/lib/buckets";

/* --------------------------------------------------------------------------
   Trip paperwork.

   The file itself goes straight from the browser to Supabase Storage — a
   server action would have to carry it through a request body with a 1 MB
   default limit, which a photo from a phone clears in a second. What comes
   back here is the record of it.

   The object key is authoritative: `<tenant>/<trip>/<uuid>-<name>`. Storage
   policies compare the first segment against the caller's tenant, the table
   has a CHECK that says the same thing, and this action rebuilds the prefix
   from the server's own idea of who you are rather than trusting the client's.
   -------------------------------------------------------------------------- */

/** Where a file for this trip must be written. The caller uploads to exactly
 *  this key; anything else is refused by the storage policy. */
export async function attachmentPrefix(tripId: string): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // RLS shows every profile in the caller's tenant, so this must filter by the
  // signed-in user or it matches all of them.
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .single();
  if (!profile?.tenant_id) return null;

  return `${profile.tenant_id}/${tripId}/`;
}

export async function recordAttachments(
  items: {
    tripId: string;
    path: string;
    fileName: string;
    mimeType?: string | null;
    sizeBytes?: number | null;
    kind?: "pod" | "photo" | "document" | "weighbridge" | "other";
  }[],
): Promise<ActionResult<{ count: number }>> {
  try {
    if (!items.length) return ok({ count: 0 });

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return fail("Not signed in");

    const { data: profile } = await supabase
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .single();
    if (!profile?.tenant_id) return fail("Could not resolve your company");

    const rows = items.map((a) => ({
      tenant_id: profile.tenant_id,
      trip_id: a.tripId,
      kind: a.kind ?? "document",
      path: a.path,
      file_name: a.fileName,
      mime_type: a.mimeType ?? null,
      size_bytes: a.sizeBytes ?? null,
      uploaded_by: user.id,
    }));

    const { error } = await supabase.from("trip_attachments").insert(rows);
    if (error) throw error;

    revalidatePath("/trips");
    items.forEach((a) => revalidatePath(`/trips/${a.tripId}`));
    return ok({ count: rows.length }, `${rows.length} file${rows.length === 1 ? "" : "s"} attached`);
  } catch (e) {
    return fail(e);
  }
}

/**
 * Short-lived links for viewing. The bucket is private, so a URL pasted into a
 * chat stops working rather than becoming a permanent back door.
 */
export async function signedUrls(
  paths: string[],
  seconds = 60 * 10,
): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const supabase = await createClient();
  const { data } = await supabase.storage.from(TRIP_FILES).createSignedUrls(paths, seconds);
  const out: Record<string, string> = {};
  for (const row of data ?? []) {
    if (row.signedUrl && row.path) out[row.path] = row.signedUrl;
  }
  return out;
}

/** Nothing is deleted — see CLAUDE.md. The row is voided and the object stays. */
export async function voidAttachment(
  id: string,
  reason: string,
): Promise<ActionResult> {
  try {
    if (!reason.trim()) return fail("A reason is required");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("trip_attachments")
      .update({ deleted_at: new Date().toISOString(), void_reason: reason.trim() })
      .eq("id", id)
      .select("trip_id")
      .single();
    if (error) throw error;
    revalidatePath("/trips");
    if (data?.trip_id) revalidatePath(`/trips/${data.trip_id}`);
    return ok(undefined, "Attachment voided");
  } catch (e) {
    return fail(e);
  }
}
