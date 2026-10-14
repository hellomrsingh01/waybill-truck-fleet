"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Modal } from "./modal";
import { FilePicker } from "./file-picker";
import { Button } from "./primitives";
import { cn } from "@/lib/cn";
import type { ActionResult } from "@/lib/action-result";

/* --------------------------------------------------------------------------
   A form is described rather than hand-written. Every entity in the product
   has the same needs — sectioned fields, required marks, currency and date
   handling, a server action, a toast — so describing the fields keeps each
   module to a list instead of three hundred lines of markup apiece.
   -------------------------------------------------------------------------- */

export type Option = { value: string; label: string };

export type Field = {
  name: string;
  label: string;
  type?:
    | "text" | "number" | "money" | "date" | "datetime"
    | "select" | "combo" | "textarea" | "checkbox" | "tel" | "email"
    | "files";
  required?: boolean;
  options?: Option[];
  section?: string;
  span?: 1 | 2;
  hint?: string;
  placeholder?: string;
  step?: string;
  /** Hide the field unless this other field has one of these values. */
  showWhen?: { field: string; equals: string[] };
};

export type FormValues = Record<string, string | number | boolean | null | undefined>;

function Label({ field }: { field: Field }) {
  return (
    <span className="eyebrow mb-1 flex items-center gap-1">
      {field.label}
      {field.required ? <span className="text-crit-500">*</span> : null}
    </span>
  );
}

const INPUT =
  "h-9 w-full rounded-md border bg-[var(--surface)] px-2.5 text-[0.875rem] outline-none transition-colors placeholder:text-[var(--text-faint)] focus:border-brand-400 disabled:opacity-50";

function Control({
  field,
  value,
  onChange,
}: {
  field: Field;
  value: unknown;
  onChange: (v: string | boolean) => void;
}) {
  const v = value ?? "";

  if (field.type === "select") {
    return (
      <select
        id={field.name}
        className={cn(INPUT, "pr-8")}
        value={String(v)}
        onChange={(e) => onChange(e.target.value)}
        required={field.required}
      >
        <option value="">{field.placeholder ?? "Select…"}</option>
        {(field.options ?? []).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }

  if (field.type === "files") return null; // rendered by the form, not here

  // A combo is a text box with suggestions. Document types and equipment types
  // both want the common cases one click away without forbidding the unusual
  // one — a fleet that hauls into a refinery will need a certificate nobody
  // thought to put in the list.
  if (field.type === "combo") {
    const listId = `${field.name}-options`;
    return (
      <>
        <input
          id={field.name}
          list={listId}
          className={INPUT}
          value={String(v)}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
          required={field.required}
        />
        <datalist id={listId}>
          {(field.options ?? []).map((o) => (
            <option key={o.value} value={o.value} />
          ))}
        </datalist>
      </>
    );
  }

  if (field.type === "textarea") {
    return (
      <textarea
        id={field.name}
        rows={3}
        className={cn(INPUT, "h-auto py-2 leading-relaxed")}
        value={String(v)}
        placeholder={field.placeholder}
        onChange={(e) => onChange(e.target.value)}
        required={field.required}
      />
    );
  }

  if (field.type === "checkbox") {
    return (
      <label className="flex h-9 items-center gap-2 text-[0.875rem]">
        <input
          id={field.name}
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
          className="size-4 rounded border accent-[var(--color-brand-600)]"
        />
        {field.hint ?? "Yes"}
      </label>
    );
  }

  const inputType =
    field.type === "money" || field.type === "number"
      ? "number"
      : field.type === "datetime"
        ? "datetime-local"
        : field.type ?? "text";

  return (
    <div className="relative">
      {field.type === "money" ? (
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-[0.75rem] text-[var(--text-faint)]">
          AED
        </span>
      ) : null}
      <input
        id={field.name}
        type={inputType}
        step={field.step ?? (field.type === "money" ? "0.01" : undefined)}
        className={cn(INPUT, field.type === "money" && "pl-11 text-right tnum")}
        value={String(v)}
        placeholder={field.placeholder}
        onChange={(e) => onChange(e.target.value)}
        required={field.required}
      />
    </div>
  );
}

export function EntityForm({
  open,
  onOpenChange,
  title,
  description,
  fields,
  initial,
  submitLabel = "Save",
  action,
  afterSave,
  wide = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  fields: Field[];
  initial?: FormValues;
  submitLabel?: string;
  action: (values: FormValues) => Promise<ActionResult>;
  /** Runs after a successful save, with the record's id — for work that needs
   *  something to attach itself to, such as uploading a trip's paperwork.
   *  Returning a message replaces the toast. */
  afterSave?: (id: string, files: File[]) => Promise<string | void>;
  wide?: boolean;
}) {
  const router = useRouter();
  const [values, setValues] = React.useState<FormValues>(initial ?? {});
  // Files are held outside `values` on purpose: a File is not a column, and
  // nothing that cannot reach the database should travel with what can.
  const [files, setFiles] = React.useState<File[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Reset to the record being edited each time the form opens. Adjusting state
  // during render is the supported way to react to a changed prop — doing it in
  // an effect would paint one frame with the previous record's values.
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setValues(initial ?? {});
      setFiles([]);
      setError(null);
    }
  }

  const sections = React.useMemo(() => {
    const map = new Map<string, Field[]>();
    fields.forEach((f) => {
      const key = f.section ?? "";
      map.set(key, [...(map.get(key) ?? []), f]);
    });
    return [...map.entries()];
  }, [fields]);

  function visible(f: Field) {
    if (!f.showWhen) return true;
    return f.showWhen.equals.includes(String(values[f.showWhen.field] ?? ""));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await action(values);
    if (!res.ok) {
      setBusy(false);
      setError(res.error);
      return;
    }

    let message = res.message ?? "Saved";
    if (afterSave) {
      const id = (res.data as { id?: string } | undefined)?.id;
      if (id) {
        try {
          const extra = await afterSave(id, files);
          if (extra) message = extra;
        } catch (err) {
          // The record is saved; only the follow-on failed. Say which, rather
          // than leaving someone to guess whether the trip exists.
          setBusy(false);
          setError(
            `${message}, but the files did not upload: ` +
              (err instanceof Error ? err.message : String(err)),
          );
          router.refresh();
          return;
        }
      }
    }

    setBusy(false);
    toast.success(message);
    setFiles([]);
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      wide={wide}
      error={error}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="entity-form" variant="primary" disabled={busy}>
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id="entity-form" onSubmit={submit} className="flex flex-col gap-5">
        {sections.map(([section, group]) => {
          const shown = group.filter(visible);
          if (!shown.length) return null;
          return (
            <fieldset key={section || "main"} className="min-w-0">
              {section ? (
                <legend className="eyebrow mb-2.5 w-full border-b pb-1.5">{section}</legend>
              ) : null}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {shown.map((f) => (
                  <label
                    key={f.name}
                    htmlFor={f.name}
                    className={cn("flex min-w-0 flex-col", f.span === 2 && "sm:col-span-2")}
                  >
                    <Label field={f} />
                    {f.type === "files" ? (
                      <FilePicker files={files} onChange={setFiles} disabled={busy} />
                    ) : (
                      <Control
                        field={f}
                        value={values[f.name]}
                        onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))}
                      />
                    )}
                    {f.hint && f.type !== "checkbox" ? (
                      <span className="mt-1 text-[0.72rem] text-[var(--text-faint)]">{f.hint}</span>
                    ) : null}
                  </label>
                ))}
              </div>
            </fieldset>
          );
        })}
      </form>
    </Modal>
  );
}
