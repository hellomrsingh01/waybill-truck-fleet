"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, FileText, GraduationCap, Plus, Shapes, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardHeader, Button } from "@/components/ui/primitives";
import { VoidDialog } from "@/components/ui/row-actions";
import { saveRecord, voidRecord } from "@/lib/crud";
import { cn } from "@/lib/cn";

export type ListRow = {
  id: string;
  kind: string;
  name: string;
  column_label: string | null;
  in_compliance: boolean;
  is_active: boolean;
  is_system: boolean;
  sort_order: number;
};

const INPUT =
  "h-9 w-full rounded-md border bg-[var(--surface)] px-2.5 text-[0.875rem] outline-none placeholder:text-[var(--text-faint)] focus:border-brand-400";

/** Pastel chips, matched to the settings screens. Keyed by list and name,
 *  because RFID is lavender on documents and green on training. */
const PILL: Record<string, { bg: string; fg: string }> = {
  "doc_type:Passport": { bg: "#D5F4F7", fg: "#0E7490" },
  "doc_type:Visa": { bg: "#EDE9FE", fg: "#6D28D9" },
  "doc_type:EID Card": { bg: "#D1FAE5", fg: "#047857" },
  "doc_type:License": { bg: "#DCFCE7", fg: "#15803D" },
  "doc_type:Medical": { bg: "#FFEDD5", fg: "#C2410C" },
  "doc_type:Health Insurance": { bg: "#CFFAFE", fg: "#0E7490" },
  "doc_type:Contract": { bg: "#F1F5F9", fg: "#475569" },
  "doc_type:Work Permit": { bg: "#ECFCCB", fg: "#3F6212" },
  "doc_type:CICPA": { bg: "#EDE9FE", fg: "#6D28D9" },
  "doc_type:Gate Pass": { bg: "#FEF9C3", fg: "#A16207" },
  "doc_type:FMS - IVMS": { bg: "#FFEDD5", fg: "#C2410C" },
  "doc_type:RFID Card": { bg: "#EDE9FE", fg: "#6D28D9" },
  "doc_type:Warning Letter": { bg: "#FCE7F3", fg: "#BE185D" },
  "doc_type:Accident Report": { bg: "#FEF3C7", fg: "#B45309" },
  "doc_type:Other": { bg: "#F1F5F9", fg: "#64748B" },
  "training_category:DDC (HV) Training": { bg: "#DBEAFE", fg: "#1D4ED8" },
  "training_category:DDC (LV) Training": { bg: "#D1FAE5", fg: "#047857" },
  "training_category:DDC (HE) Training": { bg: "#DCFCE7", fg: "#15803D" },
  "training_category:H2S Level-1 ATA": { bg: "#CFFAFE", fg: "#0E7490" },
  "training_category:H2S Level-2": { bg: "#CFFAFE", fg: "#0E7490" },
  "training_category:Fire Fighting": { bg: "#FFEDD5", fg: "#C2410C" },
  "training_category:First Aid": { bg: "#FCE7F3", fg: "#BE185D" },
  "training_category:ADNOC Medical Examination": { bg: "#CFFAFE", fg: "#0E7490" },
  "training_category:Onshore Induction + ADNOC Life Saving Rules": { bg: "#D1FAE5", fg: "#047857" },
  "training_category:3rd Party Certification": { bg: "#EDE9FE", fg: "#6D28D9" },
  "training_category:RFID Card": { bg: "#DCFCE7", fg: "#15803D" },
  "training_type:Safety": { bg: "#FCE7F3", fg: "#BE185D" },
  "training_type:Equipment": { bg: "#DBEAFE", fg: "#1D4ED8" },
  "training_type:License Renewal": { bg: "#EDE9FE", fg: "#6D28D9" },
  "training_type:Compliance": { bg: "#DCFCE7", fg: "#15803D" },
};

const EXTRA = [
  { bg: "#DBEAFE", fg: "#1D4ED8" },
  { bg: "#D1FAE5", fg: "#047857" },
  { bg: "#FFEDD5", fg: "#C2410C" },
  { bg: "#EDE9FE", fg: "#6D28D9" },
  { bg: "#FCE7F3", fg: "#BE185D" },
  { bg: "#FEF9C3", fg: "#A16207" },
  { bg: "#CFFAFE", fg: "#0E7490" },
];

function pillOf(kind: string, name: string) {
  const known = PILL[`${kind}:${name}`];
  if (known) return known;
  let n = 0;
  for (const ch of name) n = (n + ch.charCodeAt(0)) % EXTRA.length;
  return EXTRA[n];
}

function Switch({ on, label, disabled, onClick }: { on: boolean; label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors disabled:opacity-50",
        on ? "bg-good-500" : "bg-[var(--line)]",
      )}
    >
      <span className={cn("absolute top-0.5 size-4 rounded-full bg-white transition-transform", on ? "left-4" : "left-0.5")} />
    </button>
  );
}

function Catalogue({
  title,
  hint,
  icon,
  kind,
  rows,
  columns,
}: {
  title: string;
  hint: string;
  icon: React.ReactNode;
  kind: ListRow["kind"];
  rows: ListRow[];
  columns: boolean;
}) {
  const mine = rows.filter((r) => r.kind === kind).sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
  const active = mine.filter((r) => r.is_active).length;
  const shown = mine.filter((r) => r.is_active && r.in_compliance).length;
  const [name, setName] = React.useState("");
  const [label, setLabel] = React.useState("");
  const [busy, setBusy] = React.useState<string | null>(null);
  const [voiding, setVoiding] = React.useState<ListRow | null>(null);

  async function patch(id: string, values: Record<string, unknown>) {
    setBusy(id);
    const res = await saveRecord("workforce_lists", values, id);
    setBusy(null);
    if (!res.ok) toast.error(res.error);
  }

  async function move(row: ListRow, dir: -1 | 1) {
    const i = mine.findIndex((r) => r.id === row.id);
    const j = i + dir;
    if (j < 0 || j >= mine.length) return;
    const next = [...mine];
    [next[i], next[j]] = [next[j], next[i]];
    setBusy(row.id);
    const saved = await Promise.all([
      saveRecord("workforce_lists", { sort_order: i + 1 }, next[i].id),
      saveRecord("workforce_lists", { sort_order: j + 1 }, next[j].id),
    ]);
    setBusy(null);
    const failed = saved.find((r) => !r.ok);
    if (failed && !failed.ok) toast.error(failed.error);
  }

  async function add() {
    const next = name.trim();
    if (!next) return;
    setBusy("add");
    const order = (mine[mine.length - 1]?.sort_order ?? 0) + 1;
    const res = await saveRecord("workforce_lists", {
      kind,
      name: next,
      column_label: columns ? label.trim() || null : null,
      in_compliance: columns,
      is_active: true,
      sort_order: order,
    });
    setBusy(null);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setName("");
    setLabel("");
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={<span className="inline-flex items-center gap-2">{icon}{title}</span>}
        action={<span className="text-[0.75rem] text-[var(--text-faint)]">{active} active</span>}
      />
      <p className="px-5 pb-3 text-[0.8rem] leading-relaxed text-[var(--text-soft)]">{hint}</p>
      {columns ? (
        <p className="px-5 pb-3 text-[0.78rem] text-[var(--text-faint)]">
          {shown} shown as compliance columns. Switched-off types are hidden from uploads and compliance; existing records keep them.
        </p>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full table-fixed text-[0.84rem]">
          <colgroup>
            <col className="w-16" />
            <col />
            <col className="w-40" />
            <col className="w-36" />
            <col className="w-24" />
            <col className="w-14" />
          </colgroup>
          <thead>
            <tr className="border-y bg-[var(--surface-sunk)] text-left">
              <th className="eyebrow px-5 py-2 font-semibold">Order</th>
              <th className="eyebrow px-3 py-2 font-semibold">Name</th>
              <th className="eyebrow px-3 py-2 font-semibold">{columns ? "Column label" : null}</th>
              <th className="eyebrow px-3 py-2 text-center font-semibold">{columns ? "In compliance" : null}</th>
              <th className="eyebrow px-3 py-2 text-center font-semibold">Active</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {mine.map((row, i) => (
              <tr key={row.id} className="border-b">
                <td className="px-5 py-2">
                  <span className="inline-flex flex-col">
                    <button
                      type="button"
                      aria-label={`Move ${row.name} up`}
                      disabled={i === 0 || busy !== null}
                      onClick={() => move(row, -1)}
                      className="cursor-pointer text-[var(--text-faint)] hover:text-[var(--text)] disabled:cursor-default disabled:opacity-30"
                    >
                      <ChevronUp className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${row.name} down`}
                      disabled={i === mine.length - 1 || busy !== null}
                      onClick={() => move(row, 1)}
                      className="cursor-pointer text-[var(--text-faint)] hover:text-[var(--text)] disabled:cursor-default disabled:opacity-30"
                    >
                      <ChevronDown className="size-3.5" />
                    </button>
                  </span>
                </td>
                <td className="px-3 py-2">
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="inline-flex items-center rounded-full px-2 py-0.5 text-[0.72rem] font-medium leading-5"
                      style={{ background: pillOf(kind, row.name).bg, color: pillOf(kind, row.name).fg }}
                    >
                      {row.name}
                    </span>
                    {row.is_system ? <span className="text-[0.72rem] text-[var(--text-faint)]">System</span> : null}
                  </span>
                </td>
                <td className="px-3 py-2 text-[var(--text-soft)]">{columns ? (row.column_label || "—") : null}</td>
                <td className="px-3 py-2 text-center">
                  {columns ? (
                    <input
                      type="checkbox"
                      checked={row.in_compliance}
                      disabled={busy !== null}
                      aria-label={`${row.name} in compliance`}
                      onChange={() => patch(row.id, { in_compliance: !row.in_compliance })}
                      className="size-4 cursor-pointer accent-brand-600"
                    />
                  ) : null}
                </td>
                <td className="px-3 py-2 text-center">
                  <Switch
                    on={row.is_active}
                    label={`${row.name} active`}
                    disabled={busy !== null}
                    onClick={() => patch(row.id, { is_active: !row.is_active })}
                  />
                </td>
                <td className="px-3 py-2 text-center">
                  {row.is_system ? null : (
                    <button
                      type="button"
                      aria-label={`Remove ${row.name}`}
                      disabled={busy !== null}
                      onClick={() => setVoiding(row)}
                      className="cursor-pointer rounded p-1 text-[var(--text-faint)] hover:text-crit-500 disabled:opacity-40"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-5 py-3">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New name, e.g. Fire extinguisher certificate"
          className={cn(INPUT, "min-w-[16rem] flex-1")}
        />
        {columns ? (
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Column label (optional)"
            className={cn(INPUT, "w-44")}
          />
        ) : null}
        <Button type="button" variant="primary" onClick={add} disabled={busy !== null || !name.trim()}>
          <Plus className="size-3.5" />
          Add
        </Button>
      </div>
      <VoidDialog
        open={voiding !== null}
        onOpenChange={(next) => { if (!next) setVoiding(null); }}
        label="type"
        subject={voiding?.name ?? ""}
        action={async (reason) => {
          if (!voiding) return { ok: false, error: "Nothing to remove" };
          return voidRecord("workforce_lists", voiding.id, reason);
        }}
      />
    </Card>
  );
}

export function WorkforceSettings({ rows }: { rows: ListRow[] }) {
  return (
    <div className="mt-4 flex flex-col gap-4">
      <Catalogue
        title="Employee document types"
        hint="Types offered when uploading employee documents. Tick In compliance to show a type as a column on the Compliance tab."
        icon={<FileText className="size-4" />}
        kind="doc_type"
        rows={rows}
        columns
      />
      <Catalogue
        title="Training categories"
        hint="Categories offered on training records. Tick In compliance to show a category as a column on the Compliance training matrix."
        icon={<GraduationCap className="size-4" />}
        kind="training_category"
        rows={rows}
        columns
      />
      <Catalogue
        title="Training types"
        hint="Types offered on training records."
        icon={<Shapes className="size-4" />}
        kind="training_type"
        rows={rows}
        columns={false}
      />
    </div>
  );
}
