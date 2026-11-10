"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Modal } from "@/components/ui/modal";
import { money } from "@/lib/format";
import { saveOffday } from "./actions";

export type DayMark = "full" | "off" | "absent" | "vacation" | null;

export type SheetDay = { date: string; weekday: number; mark: DayMark; hours: number };

export type SheetWorker = {
  id: string;
  code: string;
  name: string;
  trade: string;
  nat: string;
  status: string;
  onPayroll: boolean;
  rate: number | null;
  offday: number | null;
  days: SheetDay[];
  basic: number;
  normalOt: number;
  offdayOt: number;
  holidayOt: number;
  incentive: number;
  net: number;
};

const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const LETTER = ["S", "M", "T", "W", "T", "F", "S"];

const CELL: Record<Exclude<DayMark, null>, string> = {
  full: "bg-[#d9f3e2] dark:bg-[#1c3d32]",
  off: "bg-[#f6e3c0] dark:bg-[#3d3018]",
  absent: "bg-[#f8d6d6] dark:bg-[#3d2226]",
  vacation: "bg-[#f8f1dc] dark:bg-[#3a3424]",
};

function markOf(day: SheetDay) {
  if (day.mark !== "vacation") return null;
  return "v";
}

export function AttendanceSheet({
  workers,
  days,
  net,
  title,
  range,
  readOnly = false,
}: {
  workers: SheetWorker[];
  days: { date: string; weekday: number; dom: number }[];
  net: number;
  title: string;
  range: string;
  readOnly?: boolean;
}) {
  const [open, setOpen] = useState<SheetWorker | null>(null);

  const columns = `2.25rem 4.5rem 13.5rem 5.75rem 2.75rem 3.25rem 11.5rem repeat(${days.length}, minmax(1.35rem, 1fr))`;

  return (
    <div className="mt-3 overflow-hidden rounded-xl border bg-[var(--surface)] text-[var(--text)]">
      <div className="flex flex-wrap items-baseline gap-x-3 bg-[var(--surface-sunk)] px-4 py-2">
        <h2 className="text-[0.72rem] font-semibold uppercase tracking-[0.08em]">{title}</h2>
        <p className="text-[0.72rem] text-[var(--text-soft)]">{range}</p>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[1100px]">
          <div className="grid items-end bg-[var(--surface-sunk)] px-2 py-1.5 text-[0.62rem] font-medium uppercase tracking-wide text-[var(--text-faint)]" style={{ gridTemplateColumns: columns }}>
            <span>Sl</span>
            <span>Emp no</span>
            <span>Employee name</span>
            <span>Job trade</span>
            <span className="pl-1">Nat</span>
            <span className="pr-2 text-right">Rate</span>
            <span className="pl-2">Breakdown</span>
            {days.map((day) => (
              <span key={day.date} className="flex flex-col items-center justify-end self-stretch border-l leading-none">
                <span className={`grid w-full py-0.5 text-center ${day.weekday === 5 ? "bg-[#f0d7a8] text-[#8a5a12] dark:bg-[#6b4e1e] dark:text-[#f3ddb0]" : ""}`}>
                  <span>{day.dom}</span>
                  <span className="text-[0.58rem]">{LETTER[day.weekday]}</span>
                </span>
              </span>
            ))}
          </div>
          {workers.length === 0 ? (
            <p className="px-4 py-16 text-center text-[0.875rem] text-[var(--text-soft)]">No workers on this sheet</p>
          ) : workers.map((worker, index) => (
            <div key={worker.id} className={`grid items-center border-t px-2 ${index % 2 ? "bg-[var(--surface-sunk)]" : "bg-[var(--surface)]"}`} style={{ gridTemplateColumns: columns }}>
              <span className="text-[0.75rem] text-[var(--text-faint)]">{index + 1}</span>
              <span className="font-mono text-[0.72rem] text-[var(--text-soft)]">{worker.code}</span>
              <span className="py-2 pr-2">
                <button type="button" onClick={() => setOpen(worker)} className="block text-left text-[0.84rem] font-semibold hover:underline">
                  {worker.name}
                </button>
                {worker.onPayroll ? null : (
                  <span className="mt-0.5 block whitespace-nowrap text-[0.6rem] font-semibold uppercase tracking-wide text-warn-600 dark:text-warn-300">
                    No salary set — not on payroll
                  </span>
                )}
              </span>
              <span className="text-[0.8rem] text-[var(--text-soft)]">{worker.trade}</span>
              <span>
                <span className="rounded bg-[#f3ddb0] px-1.5 py-0.5 text-[0.65rem] font-bold text-amber-800 dark:bg-[#6b4e1e] dark:text-[#f3ddb0]">{worker.nat}</span>
              </span>
              <span className="pr-2 text-right text-[0.8rem] text-[var(--text-soft)]">{worker.rate == null ? "—" : money(worker.rate)}</span>
              <span className="py-1.5 pl-2 text-[0.72rem] leading-[1.15rem] text-[var(--text-soft)]">
                <span className="block">Basic — Current Mo</span>
                <span className="block">Normal OT — Prev Mo</span>
                <span className="block">Off-day OT — Prev Mo</span>
                <span className="block">Holiday OT — Prev Mo</span>
                <span className="block">Incentives</span>
              </span>
              {worker.days.map((day) => (
                <span
                  key={day.date}
                  className={`flex h-full items-start justify-center border-l pt-1.5 text-[0.68rem] font-medium text-[var(--text-soft)] ${day.mark ? CELL[day.mark] : ""}`}
                  style={{ alignSelf: "stretch" }}
                >
                  {markOf(day)}
                </span>
              ))}
            </div>
          ))}
          {workers.length ? (
            <div className="grid items-stretch border-t bg-[var(--surface-sunk)] px-2 py-2 text-[0.68rem] font-semibold uppercase tracking-wide text-[var(--text-soft)]" style={{ gridTemplateColumns: columns }}>
              <span className="col-span-6 self-center">{workers.length} workers · totals</span>
              <span className="self-center">Net payroll {money(net)}</span>
              {days.map((day) => <span key={day.date} className="border-l" />)}
            </div>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-2 text-[0.72rem] text-[var(--text-soft)]">
        <span className="flex flex-wrap gap-3">
          <Key swatch={CELL.full} label="Full day" />
          <Key swatch={CELL.off} label="Off day" />
          <Key swatch={CELL.absent} label="Absent" />
          <Key swatch={CELL.vacation} label="On vacation" />
        </span>
        <span>{readOnly ? "Click any worker for the breakdown" : "Click any worker for the breakdown and to set their off day"}</span>
      </div>
      <WorkerDialog worker={open} readOnly={readOnly} onOpenChange={(next) => { if (!next) setOpen(null); }} />
    </div>
  );
}

function Key({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`size-2.5 rounded-sm border ${swatch}`} />
      {label}
    </span>
  );
}

function WorkerDialog({ worker, readOnly, onOpenChange }: { worker: SheetWorker | null; readOnly?: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [weekday, setWeekday] = useState(worker?.offday == null ? "" : String(worker.offday));
  const [error, setError] = useState<string | null>(null);
  const [seen, setSeen] = useState(worker?.id);
  if (worker && seen !== worker.id) {
    setSeen(worker.id);
    setWeekday(worker.offday == null ? "" : String(worker.offday));
    setError(null);
  }

  function save() {
    if (!worker) return;
    setError(null);
    start(async () => {
      const result = await saveOffday(worker.id, weekday === "" ? null : Number(weekday));
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success(result.message ?? "Off day saved");
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Modal
      open={worker != null}
      onOpenChange={onOpenChange}
      title={worker?.name ?? "Worker"}
      description={worker ? `${worker.code} · ${worker.trade}` : undefined}
      error={error}
      footer={
        <>
          <button type="button" onClick={() => onOpenChange(false)} className="h-9 rounded-md border px-3 text-[0.85rem]">{readOnly ? "Close" : "Cancel"}</button>
          {readOnly ? null : (
          <button type="button" onClick={save} disabled={pending} className="h-9 rounded-md bg-brand-600 px-3 text-[0.85rem] font-medium text-white disabled:opacity-50">
            {pending ? "Saving" : "Save off day"}
          </button>
          )}
        </>
      }
    >
      {worker ? (
        <div className="space-y-4 px-5 py-4">
          <label className="block text-[0.8rem] font-medium">
            Weekly off day
            <select
              value={weekday}
              onChange={(e) => setWeekday(e.target.value)}
              disabled={readOnly}
              className="mt-1 h-9 w-full rounded-md border bg-[var(--surface)] px-2 text-[0.875rem] disabled:opacity-70"
            >
              <option value="">No weekly off day</option>
              {WEEK.map((label, index) => <option key={label} value={index}>{label}</option>)}
            </select>
          </label>
          <dl className="space-y-1 text-[0.85rem]">
            <Line k="Basic — current month" v={worker.basic} />
            <Line k="Normal OT — previous month" v={worker.normalOt} />
            <Line k="Off-day OT — previous month" v={worker.offdayOt} />
            <Line k="Holiday OT — previous month" v={worker.holidayOt} />
            <Line k="Incentives" v={worker.incentive} />
            <Line k="Net payroll" v={worker.net} strong />
          </dl>
          {worker.onPayroll ? null : (
            <p className="text-[0.8rem] text-crit-600 dark:text-crit-300">No salary set — this worker is not on payroll.</p>
          )}
        </div>
      ) : null}
    </Modal>
  );
}

function Line({ k, v, strong }: { k: string; v: number; strong?: boolean }) {
  return (
    <div className={`flex justify-between border-b border-[var(--line)] py-1 ${strong ? "font-semibold" : ""}`}>
      <dt>{k}</dt>
      <dd className="tnum">{money(v)}</dd>
    </div>
  );
}

