"use client";

import * as React from "react";
import { Paperclip, X, FileText, ImageIcon } from "lucide-react";
import { cn } from "@/lib/cn";

const MAX_BYTES = 20 * 1024 * 1024; // matches the bucket's own limit

export const ACCEPT =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf," +
  "application/msword," +
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document," +
  "application/vnd.ms-excel," +
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet," +
  "text/plain,text/csv";

function readable(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Picks files and holds them. It uploads nothing: a trip has no id until it is
 * saved, so the files wait here and go up once there is something to attach
 * them to.
 */
export function FilePicker({
  files,
  onChange,
  disabled,
  single,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
  single?: boolean;
}) {
  const input = React.useRef<HTMLInputElement>(null);
  const [over, setOver] = React.useState(false);
  const [tooBig, setTooBig] = React.useState<string[]>([]);

  function add(incoming: FileList | null) {
    if (!incoming) return;
    const next: File[] = [];
    const rejected: string[] = [];
    for (const f of Array.from(incoming)) {
      if (f.size > MAX_BYTES) rejected.push(f.name);
      else if (!files.some((x) => x.name === f.name && x.size === f.size)) next.push(f);
    }
    setTooBig(rejected);
    if (single) {
      const chosen = next[0] ?? incoming[0];
      if (chosen && chosen.size <= MAX_BYTES) onChange([chosen]);
      return;
    }
    if (next.length) onChange([...files, ...next]);
  }

  if (single) {
    return (
      <div className="min-w-0">
        <label className="flex h-9 cursor-pointer items-center gap-3 rounded-md border bg-[var(--surface)] px-2 text-[0.84rem]">
          <span className="rounded-md bg-brand-50 px-2.5 py-1 text-[0.8rem] font-medium text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
            Choose file
          </span>
          <span className={cn("min-w-0 truncate", files[0] ? "text-[var(--text)]" : "text-[var(--text-faint)]")}>
            {files[0]?.name ?? "No file chosen"}
          </span>
          <input
            type="file"
            accept={ACCEPT}
            className="sr-only"
            disabled={disabled}
            onChange={(e) => {
              add(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        {tooBig.length ? (
          <p className="mt-1.5 text-[0.75rem] text-crit-600 dark:text-crit-300">
            Too large (20 MB limit): {tooBig.join(", ")}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="min-w-0">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!disabled) add(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-1 rounded-md border border-dashed px-4 py-5 text-center transition-colors",
          over ? "border-brand-400 bg-brand-50 dark:bg-brand-900/20" : "bg-[var(--surface-sunk)]",
          disabled && "opacity-50",
        )}
      >
        <Paperclip className="size-4 text-[var(--text-faint)]" />
        <p className="text-[0.82rem]">
          <button
            type="button"
            disabled={disabled}
            onClick={() => input.current?.click()}
            className="font-medium text-brand-600 hover:underline dark:text-brand-300"
          >
            Choose files
          </button>{" "}
          <span className="text-[var(--text-soft)]">or drop them here</span>
        </p>
        <p className="text-[0.72rem] text-[var(--text-faint)]">
          Photos, PDFs, Word and Excel · up to 20 MB each
        </p>
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT}
          className="sr-only"
          disabled={disabled}
          onChange={(e) => {
            add(e.target.files);
            e.target.value = ""; // so the same file can be picked again
          }}
        />
      </div>

      {tooBig.length ? (
        <p className="mt-1.5 text-[0.75rem] text-crit-600 dark:text-crit-300">
          Too large (20 MB limit): {tooBig.join(", ")}
        </p>
      ) : null}

      {files.length ? (
        <ul className="mt-2 flex flex-col gap-1">
          {files.map((f) => (
            <li
              key={`${f.name}-${f.size}`}
              className="flex items-center gap-2 rounded-md border bg-[var(--surface)] px-2.5 py-1.5"
            >
              {f.type.startsWith("image/") ? (
                <ImageIcon className="size-3.5 shrink-0 text-[var(--text-faint)]" />
              ) : (
                <FileText className="size-3.5 shrink-0 text-[var(--text-faint)]" />
              )}
              <span className="min-w-0 flex-1 truncate text-[0.8rem]">{f.name}</span>
              <span className="shrink-0 text-[0.72rem] tnum text-[var(--text-faint)]">
                {readable(f.size)}
              </span>
              <button
                type="button"
                disabled={disabled}
                aria-label={`Remove ${f.name}`}
                onClick={() => onChange(files.filter((x) => x !== f))}
                className="shrink-0 rounded p-0.5 text-[var(--text-faint)] transition-colors hover:text-crit-500"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
