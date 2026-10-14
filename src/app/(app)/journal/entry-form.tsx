"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2, Loader2, Undo2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/primitives";
import { money2, isoDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import { createJournalEntry, reverseJournalEntry, type DraftLine } from "./actions";

const blank = (): DraftLine => ({ code: "", debit: "", credit: "", memo: "" });
const INPUT =
  "h-8 w-full rounded border bg-[var(--surface)] px-2 text-[0.82rem] outline-none transition-colors focus:border-brand-400";

export function NewEntryButton({
  accounts,
}: {
  accounts: { code: string; name: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [date, setDate] = React.useState(() => isoDate());
  const [memo, setMemo] = React.useState("");
  const [reference, setReference] = React.useState("");
  const [lines, setLines] = React.useState<DraftLine[]>([blank(), blank()]);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setLines([blank(), blank()]);
      setMemo("");
      setReference("");
      setError(null);
    }
  }

  const debits = lines.reduce((a, l) => a + (Number(l.debit) || 0), 0);
  const credits = lines.reduce((a, l) => a + (Number(l.credit) || 0), 0);
  const diff = Math.round((debits - credits) * 100) / 100;
  const balanced = diff === 0 && debits > 0;

  function update(i: number, patch: Partial<DraftLine>) {
    setLines((s) => s.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  }

  async function submit() {
    setBusy(true);
    setError(null);
    const res = await createJournalEntry({ entry_date: date, memo, reference, lines });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    toast.success("Entry posted");
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)}>
        <Plus className="size-3.5" />
        New entry
      </Button>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Journal entry"
        description="Debits must equal credits. A posted entry cannot be edited afterwards — only reversed."
        wide
        error={error}
        footer={
          <>
            <span
              className={cn(
                "mr-auto text-[0.82rem] tnum",
                balanced ? "text-good-500 dark:text-good-300" : "text-[var(--text-soft)]",
              )}
            >
              {balanced
                ? `Balanced at ${money2(debits)}`
                : `Debits ${money2(debits)} · Credits ${money2(credits)} · out by ${money2(Math.abs(diff))}`}
            </span>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={submit} disabled={busy || !balanced || !memo}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Post entry
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col">
              <span className="eyebrow mb-1">Date</span>
              <input id="je-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={INPUT} />
            </label>
            <label className="flex flex-col sm:col-span-2">
              <span className="eyebrow mb-1">Narrative</span>
              <input
                id="je-memo"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="Depreciation charge for September"
                className={INPUT}
              />
            </label>
          </div>

          <div className="overflow-hidden rounded-md border">
            <table className="w-full text-[0.82rem]">
              <thead>
                <tr>
                  <th className="eyebrow border-b bg-[var(--surface-sunk)] px-2.5 py-2 text-left">Account</th>
                  <th className="eyebrow border-b bg-[var(--surface-sunk)] px-2.5 py-2 text-left">Narrative</th>
                  <th className="eyebrow border-b bg-[var(--surface-sunk)] px-2.5 py-2 text-right">Debit</th>
                  <th className="eyebrow border-b bg-[var(--surface-sunk)] px-2.5 py-2 text-right">Credit</th>
                  <th className="border-b bg-[var(--surface-sunk)] px-1 py-2" />
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i} className="border-b last:border-0">
                    <td className="px-2 py-1.5">
                      <select
                        id={`je-code-${i}`}
                        value={l.code}
                        onChange={(e) => update(i, { code: e.target.value })}
                        className={cn(INPUT, "min-w-[11rem]")}
                      >
                        <option value="">Select account…</option>
                        {accounts.map((a) => (
                          <option key={a.code} value={a.code}>
                            {a.code} · {a.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        id={`je-memo-${i}`}
                        value={l.memo ?? ""}
                        onChange={(e) => update(i, { memo: e.target.value })}
                        className={INPUT}
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        id={`je-dr-${i}`}
                        type="number" step="0.01" value={l.debit}
                        onChange={(e) => update(i, { debit: e.target.value, credit: "" })}
                        className={cn(INPUT, "w-28 text-right tnum")}
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        id={`je-cr-${i}`}
                        type="number" step="0.01" value={l.credit}
                        onChange={(e) => update(i, { credit: e.target.value, debit: "" })}
                        className={cn(INPUT, "w-28 text-right tnum")}
                      />
                    </td>
                    <td className="px-1 py-1.5">
                      {lines.length > 2 ? (
                        <button
                          onClick={() => setLines((s) => s.filter((_, k) => k !== i))}
                          aria-label="Remove line"
                          className="grid size-6 place-items-center rounded text-[var(--text-faint)] hover:text-crit-500"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between">
            <Button size="sm" variant="secondary" onClick={() => setLines((s) => [...s, blank()])}>
              <Plus className="size-3.5" /> Add line
            </Button>
            <label className="flex items-center gap-2">
              <span className="eyebrow">Reference</span>
              <input
                id="je-ref"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className={cn(INPUT, "w-40")}
              />
            </label>
          </div>
        </div>
      </Modal>
    </>
  );
}

export function ReverseButton({ id, entryNo }: { id: string; entryNo: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function run() {
    if (reason.trim().length < 4) {
      toast.error("Give a reason — it goes on the reversing entry.");
      return;
    }
    setBusy(true);
    const res = await reverseJournalEntry(id, reason.trim());
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setOpen(false);
    toast.success("Reversed");
    router.refresh();
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 text-[0.78rem] font-medium text-[var(--text-soft)] transition-colors hover:text-crit-500"
      >
        <Undo2 className="size-3.5" /> Reverse
      </button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={`Reverse ${entryNo}`}
        wide={false}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="danger" onClick={run} disabled={busy}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Post reversal
            </Button>
          </>
        }
      >
        <p className="mb-3 text-[0.85rem] text-[var(--text-soft)]">
          The original entry stays exactly as posted. A mirror entry is written today with the
          debits and credits swapped, and both remain in the ledger.
        </p>
        <label className="flex flex-col">
          <span className="eyebrow mb-1">Reason</span>
          <input
            id="rev-reason"
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Posted to the wrong account"
            className="h-9 w-full rounded-md border bg-[var(--surface)] px-2.5 text-[0.875rem] outline-none focus:border-brand-400"
          />
        </label>
      </Modal>
    </>
  );
}
