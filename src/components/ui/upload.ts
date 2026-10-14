"use client";

import { createClient } from "@/lib/supabase/client";
import { attachmentPrefix, recordAttachments } from "@/lib/attachments";
import { TRIP_FILES } from "@/lib/buckets";

/** Strip anything that would make a confusing object key, and keep it short. */
function safeName(name: string) {
  const cleaned = name.normalize("NFKD").replace(/[^\w.\- ]+/g, "").trim().replace(/\s+/g, "-");
  return (cleaned || "file").slice(-80);
}

const kindFor = (f: File) => (f.type.startsWith("image/") ? "photo" : "document");

/**
 * Put a trip's files in the bucket, then record them.
 *
 * The browser uploads directly to Storage — routing a phone photo through a
 * server action would meet Next's 1 MB body limit — but the destination prefix
 * comes from the server, built from the signed-in user's own tenant. The
 * storage policy checks the same thing again, so a tampered key is refused
 * rather than trusted.
 */
export async function uploadTripFiles(tripId: string, files: File[]): Promise<string | void> {
  if (!files.length) return;

  const prefix = await attachmentPrefix(tripId);
  if (!prefix) throw new Error("Could not resolve your company — try signing in again");

  const supabase = createClient();
  const uploaded: {
    tripId: string;
    path: string;
    fileName: string;
    mimeType: string | null;
    sizeBytes: number;
    kind: "photo" | "document";
  }[] = [];

  for (const file of files) {
    const path = `${prefix}${crypto.randomUUID()}-${safeName(file.name)}`;
    const { error } = await supabase.storage.from(TRIP_FILES).upload(path, file, {
      contentType: file.type || undefined,
      upsert: false,
    });
    if (error) throw new Error(`${file.name}: ${error.message}`);
    uploaded.push({
      tripId,
      path,
      fileName: file.name,
      mimeType: file.type || null,
      sizeBytes: file.size,
      kind: kindFor(file),
    });
  }

  const res = await recordAttachments(uploaded);
  if (!res.ok) throw new Error(res.error);
  return `Trip created · ${files.length} file${files.length === 1 ? "" : "s"} attached`;
}
