import { FileText, ImageIcon, ExternalLink } from "lucide-react";
import { Card, CardHeader, Empty, Badge } from "@/components/ui/primitives";
import { signedUrls } from "@/lib/attachments";
import { dateTime } from "@/lib/format";

type Row = {
  id: string;
  path: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  kind: string;
  created_at: string;
  uploader?: string | null;
};

function readable(bytes: number | null) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** The bucket is private, so every link here is signed and short-lived — a URL
 *  copied out of the page stops working rather than becoming a back door. */
export async function Attachments({ rows }: { rows: Row[] }) {
  const urls = await signedUrls(rows.map((r) => r.path));

  return (
    <Card>
      <CardHeader
        title="Paperwork"
        subtitle="Delivery notes, load photos and anything else filed against this trip"
      />
      {rows.length ? (
        <ul className="divide-y">
          {rows.map((r) => {
            const url = urls[r.path];
            const isImage = (r.mime_type ?? "").startsWith("image/");
            return (
              <li key={r.id} className="flex items-center gap-3 px-5 py-2.5">
                {isImage ? (
                  <ImageIcon className="size-4 shrink-0 text-[var(--text-faint)]" />
                ) : (
                  <FileText className="size-4 shrink-0 text-[var(--text-faint)]" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.86rem] font-medium">{r.file_name}</span>
                  <span className="block text-[0.72rem] text-[var(--text-faint)]">
                    {readable(r.size_bytes)} · {dateTime(r.created_at)}
                    {r.uploader ? ` · ${r.uploader}` : ""}
                  </span>
                </span>
                <Badge tone="neutral">{r.kind}</Badge>
                {url ? (
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-[0.78rem] font-medium transition-colors hover:bg-[var(--surface-sunk)]"
                  >
                    Open <ExternalLink className="size-3" />
                  </a>
                ) : (
                  <span className="text-[0.72rem] text-[var(--text-faint)]">link unavailable</span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty
          title="No paperwork yet"
          hint="Attach the delivery note or a photo of the load when creating the trip."
        />
      )}
    </Card>
  );
}
