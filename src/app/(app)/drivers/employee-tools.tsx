"use client";

import * as React from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Download, Upload, Hash, Plus, ChevronDown, FileText, GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/modal";
import { Badge, Button } from "@/components/ui/primitives";
import { saveRecord } from "@/lib/crud";
import { EntityForm, type Field, type FormValues } from "@/components/ui/entity-form";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { AnimatePresence, motion } from "motion/react";

const BTN =
  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border bg-[var(--surface)] px-3 text-[0.85rem] font-medium transition-colors hover:bg-[var(--surface-sunk)]";

const TEMPLATE = [
  "employee_number",
  "full_name",
  "mobile",
  "nationality",
  "status",
  "licence_number",
  "joined_on",
  "base_salary",
];

function download(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function EmployeeTemplateButton() {
  return (
    <button type="button" className={BTN} onClick={() => download("employees-template.csv", TEMPLATE.join(","))}>
      <Download className="size-3.5" />
      Template
    </button>
  );
}

export function EmployeeImportButton() {
  const input = React.useRef<HTMLInputElement>(null);

  async function onFile(file: File) {
    const text = await file.text();
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const rows = Math.max(0, lines.length - 1);
    toast.message(rows ? `${rows} rows in ${file.name}. Nothing is saved yet.` : `${file.name} has a header and no rows.`);
  }

  return (
    <>
      <button type="button" className={BTN} onClick={() => input.current?.click()}>
        <Upload className="size-3.5" />
        Import
      </button>
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void onFile(file);
        }}
      />
    </>
  );
}

export function EditNumbersButton({
  people,
}: {
  people: { id: string; name: string; code: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  function start() {
    setDraft(Object.fromEntries(people.map((p) => [p.id, p.code])));
    setError(null);
    setOpen(true);
  }

  const changed = people.filter((p) => (draft[p.id] ?? "").trim() !== p.code);
  const changeNote = changed.length === 0 ? "No changes" : changed.length === 1 ? "1 change" : `${changed.length} changes`;

  async function save() {
    const blanks = changed.filter((p) => !(draft[p.id] ?? "").trim());
    if (blanks.length) {
      setError("Every employee needs a number.");
      return;
    }
    const next = changed.map((p) => (draft[p.id] ?? "").trim());
    if (new Set(next).size !== next.length || people.some((p) => !changed.includes(p) && next.includes(p.code))) {
      setError("Two employees cannot share a number.");
      return;
    }
    setPending(true);
    setError(null);
    for (const person of changed) {
      const result = await saveRecord("drivers", { code: draft[person.id].trim() }, person.id);
      if (!result.ok) {
        setError(result.error);
        setPending(false);
        return;
      }
    }
    setPending(false);
    setOpen(false);
    toast.success("Employee numbers updated.");
    router.refresh();
  }

  const count = `${people.length} ${people.length === 1 ? "employee" : "employees"}`;

  return (
    <>
      <button type="button" className={BTN} onClick={start}>
        <Hash className="size-3.5" />
        Edit numbers
      </button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        wide
        title={
          <span className="flex items-center gap-2">
            <Hash className="size-4 text-[var(--text-faint)]" />
            Edit employee numbers
            <Badge>{count}</Badge>
          </span>
        }
        error={error}
        footer={
          <div className="flex w-full items-center justify-between gap-3">
            <span className="text-[0.82rem] text-[var(--text-faint)]">{changeNote}</span>
            <span className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>Cancel</Button>
              <Button variant="primary" onClick={() => void save()} disabled={pending || changed.length === 0}>
                {pending ? "Saving…" : "Save changes"}
              </Button>
            </span>
          </div>
        }
      >
        <div className="overflow-hidden rounded-md border">
          <table className="w-full text-[0.85rem]">
            <thead>
              <tr className="border-b bg-[var(--surface-sunk)] text-left">
                <th className="w-12 px-3 py-2 font-medium text-[var(--text-faint)]">#</th>
                <th className="px-3 py-2 font-medium text-[var(--text-faint)]">Employee name</th>
                <th className="w-28 px-3 py-2 font-medium text-[var(--text-faint)]">Current</th>
                <th className="w-40 px-3 py-2 font-medium text-[var(--text-faint)]">New number</th>
              </tr>
            </thead>
            <tbody>
              {people.map((p, i) => (
                <tr key={p.id} className="border-b last:border-b-0">
                  <td className="px-3 py-2 text-[var(--text-faint)]">{i + 1}</td>
                  <td className="px-3 py-2">{p.name}</td>
                  <td className="px-3 py-2 font-mono text-[var(--text-soft)]">{p.code}</td>
                  <td className="px-3 py-2">
                    <input
                      value={draft[p.id] ?? ""}
                      onChange={(e) => setDraft((d) => ({ ...d, [p.id]: e.target.value }))}
                      aria-label={`New number for ${p.name}`}
                      className="h-9 w-full rounded-md border bg-[var(--surface)] px-3 font-mono text-[0.85rem] outline-none focus:border-brand-400"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>
    </>
  );
}

export function AddPaperButton({
  documentFields,
  trainingFields,
}: {
  documentFields: Field[];
  trainingFields: Field[];
}) {
  const [open, setOpen] = React.useState(false);
  const [which, setWhich] = React.useState<"general" | "training" | null>(null);
  const training = which === "training";

  return (
    <>
      <DropdownMenu.Root open={open} onOpenChange={setOpen}>
        <DropdownMenu.Trigger asChild>
          <Button variant="primary">
            <Plus className="size-3.5" />
            Add
            <ChevronDown className="size-3.5" />
          </Button>
        </DropdownMenu.Trigger>
        <AnimatePresence>
          {open ? (
            <DropdownMenu.Portal forceMount>
              <DropdownMenu.Content asChild align="end" sideOffset={6} forceMount>
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.97 }}
                  transition={{ duration: 0.13 }}
                  className="z-50 min-w-[13rem] overflow-hidden rounded-lg border bg-[var(--surface-raised)] py-1 shadow-lg"
                >
                  <DropdownMenu.Item
                    onSelect={() => setWhich("general")}
                    className="flex cursor-pointer items-center gap-2 px-3 py-2 text-[0.84rem] outline-none data-[highlighted]:bg-[var(--surface-sunk)]"
                  >
                    <FileText className="size-3.5" />
                    Add document
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onSelect={() => setWhich("training")}
                    className="flex cursor-pointer items-center gap-2 px-3 py-2 text-[0.84rem] outline-none data-[highlighted]:bg-[var(--surface-sunk)]"
                  >
                    <GraduationCap className="size-3.5" />
                    Add training record
                  </DropdownMenu.Item>
                </motion.div>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          ) : null}
        </AnimatePresence>
      </DropdownMenu.Root>
      <EntityForm
        open={which !== null}
        onOpenChange={(next) => { if (!next) setWhich(null); }}
        title={training ? "New training record" : "New document"}
        submitLabel={training ? "Create record" : "Upload document"}
        fields={training ? trainingFields : documentFields}
        initial={{
          owner_kind: "driver",
          category: training ? "training" : "general",
          renewal_cost: training ? "0" : undefined,
          doc_type: (training ? trainingFields : documentFields).find((f) => f.name === "doc_type")?.options?.[0]?.value ?? "",
        }}
        action={(values) => saveRecord("documents", {
          ...values,
          owner_kind: "driver",
          category: training ? "training" : "general",
        })}
        afterSave={async (id, picked) => {
          const file = picked[0];
          if (!file) return;
          const saved = await saveRecord("documents", { file_path: file.name }, id);
          if (!saved.ok) throw new Error(saved.error);
        }}
      />
    </>
  );
}

export function ExpiryWindow() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const expiry = params.get("expiry") ?? "";
  const days = params.get("days") ?? "";

  function go(next: { expiry?: string; days?: string }) {
    const q = new URLSearchParams(params.toString());
    if ("expiry" in next) {
      if (next.expiry) q.set("expiry", next.expiry);
      else q.delete("expiry");
      if (next.expiry !== "custom") q.delete("days");
    }
    if ("days" in next) {
      if (next.days) q.set("days", next.days);
      else q.delete("days");
    }
    const qs = q.toString();
    router.push(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  return (
    <div className="flex items-center gap-2">
      <div className="relative">
        <select
          value={expiry}
          aria-label="All expiry"
          onChange={(e) => go({ expiry: e.target.value })}
          className="h-9 cursor-pointer appearance-none rounded-md border bg-[var(--surface)] pl-3 pr-8 text-[0.85rem] font-medium text-[var(--text-soft)] outline-none focus:border-brand-400"
        >
          <option value="">All expiry</option>
          <option value="expired">Expired</option>
          <option value="month">Expiring in 1 month</option>
          <option value="custom">Custom duration</option>
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--text-faint)]" />
      </div>
      {expiry === "custom" ? (
        <label className="flex items-center gap-2 text-[0.85rem] text-[var(--text-soft)]">
          <input
            type="number"
            min={1}
            value={days}
            placeholder="Days"
            aria-label="Days"
            onChange={(e) => go({ days: e.target.value })}
            className="h-9 w-24 rounded-md border bg-[var(--surface)] px-3 text-[0.85rem] outline-none focus:border-brand-400"
          />
          days
        </label>
      ) : null}
    </div>
  );
}
