"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Clock, LayoutGrid, MapPin, Save, Sparkles, Trash2, Truck, Upload } from "lucide-react";
import { toast } from "sonner";
import { clearTimesheet, saveTimesheet } from "./actions";

const DAY = ["Sun", "Mon", "Tues", "Wed", "Thurs", "Fri", "Sat"];

export type EntryDay = {
  date: string;
  weekday: number;
  dom: number;
  hours: number;
  ot: number;
  offOt: number;
  holidayOt: number;
  incentive: number;
};

export type EntryWorker = {
  id: string;
  code: string;
  name: string;
  trade: string;
  nationality: string;
  rate: number | null;
  offday: number | null;
  saved: boolean;
  projectId: string;
  vehicleId: string;
  area: string;
  days: EntryDay[];
};

type Line = {
  date: string;
  weekday: number;
  dom: number;
  basic: string;
  ot: string;
  offOt: string;
  holidayOt: string;
  incentive: string;
};

function text(n: number) {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

function read(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : Number.NaN;
}

function linesOf(worker: EntryWorker): Line[] {
  return worker.days.map((day) => {
    const weekly = worker.offday != null && day.weekday === worker.offday;
    return {
      date: day.date,
      weekday: day.weekday,
      dom: day.dom,
      basic: text(day.hours),
      ot: text(day.ot),
      offOt: day.offOt === 0 && !weekly ? "" : text(day.offOt),
      holidayOt: day.holidayOt === 0 ? "" : text(day.holidayOt),
      incentive: text(day.incentive),
    };
  });
}

function emptyLines(worker: EntryWorker): Line[] {
  return linesOf({
    ...worker,
    days: worker.days.map((day) => ({ ...day, hours: 0, ot: 0, offOt: 0, holidayOt: 0, incentive: 0 })),
  });
}

export function SingleEntry({
  company,
  monthLabel,
  year,
  month,
  workers,
  projects,
  vehicles,
}: {
  company: string;
  monthLabel: string;
  year: number;
  month: number;
  workers: EntryWorker[];
  projects: { id: string; label: string }[];
  vehicles: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const worker = workers[index] ?? workers[0];
  const [seen, setSeen] = useState(worker?.id);
  const [lines, setLines] = useState<Line[]>(() => (worker ? linesOf(worker) : []));
  const [projectId, setProjectId] = useState(worker?.projectId ?? "");
  const [vehicleId, setVehicleId] = useState(worker?.vehicleId ?? "");
  const [area, setArea] = useState(worker?.area ?? "");
  const [saved, setSaved] = useState(worker?.saved ?? false);

  if (worker && seen !== worker.id) {
    setSeen(worker.id);
    setLines(linesOf(worker));
    setProjectId(worker.projectId);
    setVehicleId(worker.vehicleId);
    setArea(worker.area);
    setSaved(worker.saved);
    setError(null);
  }

  function scan() {
    toast("Scanning a timesheet isn't available yet. Enter the days in the grid.");
  }

  function shift(by: number) {
    if (!workers.length) return;
    setIndex((current) => (current + by + workers.length) % workers.length);
  }

  function patch(date: string, key: "basic" | "ot" | "offOt" | "holidayOt" | "incentive", value: string) {
    setLines((current) => current.map((line) => (line.date === date ? { ...line, [key]: value } : line)));
  }

  function save() {
    if (!worker) return;
    setError(null);
    if (!projectId) {
      setError("Choose a project");
      return;
    }
    const days = lines.map((line) => ({
      workedOn: line.date,
      hours: read(line.basic),
      otHours: read(line.ot),
      offdayOtHours: read(line.offOt),
      holidayOtHours: read(line.holidayOt),
      incentive: read(line.incentive),
    }));
    if (days.some((day) => Number.isNaN(day.hours) || Number.isNaN(day.otHours) || Number.isNaN(day.offdayOtHours) || Number.isNaN(day.holidayOtHours) || Number.isNaN(day.incentive))) {
      setError("Enter hours and amounts as positive numbers");
      return;
    }
    start(async () => {
      const result = await saveTimesheet({ driverId: worker.id, year, month, projectId, vehicleId, area, days });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(true);
      toast.success(result.message ?? "Timesheet saved");
      router.refresh();
    });
  }

  function clear() {
    if (!worker) return;
    if (saved && !window.confirm("Clear this month's timesheet?")) return;
    setError(null);
    if (!saved) {
      setLines(emptyLines(worker));
      setProjectId("");
      setVehicleId("");
      setArea("");
      return;
    }
    start(async () => {
      const result = await clearTimesheet(worker.id, year, month);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(false);
      setLines(emptyLines(worker));
      setProjectId("");
      setVehicleId("");
      setArea("");
      toast.success(result.message ?? "Timesheet cleared");
      router.refresh();
    });
  }

  if (!worker) {
    return <p className="mt-4 text-[0.875rem] text-[var(--text-soft)]">No workers on this sheet.</p>;
  }

  const basic = lines.reduce((sum, line) => sum + (read(line.basic) || 0), 0);
  const overtime = lines.reduce((sum, line) => sum + (read(line.ot) || 0) + (read(line.offOt) || 0) + (read(line.holidayOt) || 0), 0);
  const incentive = lines.reduce((sum, line) => sum + (read(line.incentive) || 0), 0);
  const offTotal = lines.reduce((sum, line) => sum + (read(line.offOt) || 0), 0);
  const holidayTotal = lines.reduce((sum, line) => sum + (read(line.holidayOt) || 0), 0);
  const otTotal = lines.reduce((sum, line) => sum + (read(line.ot) || 0), 0);

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex h-9 items-center rounded-md border bg-[var(--surface)]">
          <button type="button" onClick={() => shift(-1)} className="grid h-9 w-8 place-items-center text-[var(--text-soft)]" aria-label="Previous worker">
            <ChevronLeft className="size-4" />
          </button>
          <select
            value={worker.id}
            onChange={(event) => setIndex(workers.findIndex((item) => item.id === event.target.value))}
            aria-label="Worker"
            className="h-9 min-w-[16rem] bg-transparent px-1 text-[0.85rem] font-medium outline-none"
          >
            {workers.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}
          </select>
          <button type="button" onClick={() => shift(1)} className="grid h-9 w-8 place-items-center text-[var(--text-soft)]" aria-label="Next worker">
            <ChevronRight className="size-4" />
          </button>
        </div>
        <p className="flex items-center gap-1.5 text-[0.8rem] text-[var(--text-soft)]">
          <Clock className="size-3.5" />
          Pulled live from the {monthLabel} attendance sheet
        </p>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={scan} className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-[var(--surface)] px-3 text-[0.82rem] font-medium">
            <Sparkles className="size-3.5" /> Scan with AI
          </button>
          <button type="button" onClick={clear} disabled={pending} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-crit-500 px-3 text-[0.82rem] font-medium text-crit-600 disabled:opacity-50 dark:text-crit-300">
            <Trash2 className="size-3.5" /> Delete
          </button>
          <button type="button" onClick={save} disabled={pending} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1a2744] px-3 text-[0.82rem] font-medium text-white disabled:opacity-50">
            <Save className="size-3.5" /> {pending ? "Saving" : "Save"}
          </button>
        </div>
      </div>
      {error ? <p className="mt-2 text-[0.82rem] text-crit-600">{error}</p> : null}

      <div
        className="mt-3 overflow-hidden rounded-xl border bg-[#f7fbfe] text-[#1c2b36] dark:bg-[var(--surface)] dark:text-[var(--text)]"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => { event.preventDefault(); scan(); }}
      >
        <div className="flex items-center justify-between bg-[#d7eaf3] px-4 py-2.5 dark:bg-[#1a3040]">
          <p className="text-[0.78rem] font-semibold tracking-[0.14em]">
            {company.toUpperCase()} <span className="px-2 font-normal opacity-40">|</span> TIME SHEET
          </p>
          <span className="rounded-full bg-[#d9f3e2] px-2 py-0.5 text-[0.62rem] font-semibold tracking-wide text-[#1f7a45] dark:bg-[#1c3d32] dark:text-[#8ed4aa]">OPEN</span>
        </div>

        <button type="button" onClick={scan} className="mx-4 mt-3 flex w-[calc(100%-2rem)] items-center justify-center gap-2 rounded-md border border-dashed py-2.5 text-[0.8rem] text-[var(--text-soft)]">
          <Upload className="size-3.5" />
          Drop a timesheet here, or press Ctrl+V — AI will fill the days
        </button>

        <div className="mx-4 mt-3 grid border-t border-l sm:grid-cols-4">
          <Info label="Employee name" value={worker.name} />
          <Info label="Designation" value={worker.trade} />
          <Info label="Emp / taga no" value={worker.code} />
          <Info label="Nationality" value={worker.nationality} />
          <Info label="Rate (AED/hr)" value={worker.rate == null ? "—" : text(worker.rate)} />
          <Info label="Month & year" value={monthLabel} />
          <Info label="Off day" value={worker.offday == null ? "—" : DAY[worker.offday]} />
          <Info label="Status" value={saved ? "Logged" : "Empty"} accent />
        </div>

        <div className="mx-4 mt-3 grid gap-3 md:grid-cols-[1.3fr_1.1fr_1fr]">
          <label className="text-[0.68rem] font-semibold uppercase tracking-wide text-[var(--text-faint)]">
            <span className="mb-1 flex items-center gap-1"><LayoutGrid className="size-3.5" /> Project <span className="text-crit-600">*</span></span>
            <select value={projectId} onChange={(event) => setProjectId(event.target.value)} className="h-9 w-full rounded-md border bg-white px-2 text-[0.85rem] font-normal normal-case text-[#1c2b36] dark:bg-[var(--surface-sunk)] dark:text-[var(--text)]">
              <option value="">Select project…</option>
              {projects.map((project) => <option key={project.id} value={project.id}>{project.label}</option>)}
            </select>
          </label>
          <label className="text-[0.68rem] font-semibold uppercase tracking-wide text-[var(--text-faint)]">
            <span className="mb-1 flex items-center gap-1"><Truck className="size-3.5" /> Vehicle</span>
            <select value={vehicleId} onChange={(event) => setVehicleId(event.target.value)} className="h-9 w-full rounded-md border bg-white px-2 text-[0.85rem] font-normal normal-case text-[#1c2b36] dark:bg-[var(--surface-sunk)] dark:text-[var(--text)]">
              <option value="">Select vehicle…</option>
              {vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.label}</option>)}
            </select>
          </label>
          <label className="text-[0.68rem] font-semibold uppercase tracking-wide text-[var(--text-faint)]">
            <span className="mb-1 flex items-center gap-1"><MapPin className="size-3.5" /> Area</span>
            <input value={area} onChange={(event) => setArea(event.target.value)} placeholder="Area / Location" className="h-9 w-full rounded-md border bg-white px-2 text-[0.85rem] font-normal normal-case text-[#1c2b36] placeholder:text-[var(--text-faint)] dark:bg-[var(--surface-sunk)] dark:text-[var(--text)]" />
          </label>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full table-fixed border-collapse text-[0.78rem]">
            <colgroup>
              <col className="w-[7%]" />
              <col className="w-[9%]" />
              <col className="w-[6%]" />
              <col className="w-[10%]" />
              <col className="w-[12%]" />
              <col className="w-[12%]" />
              <col className="w-[12%]" />
              <col className="w-[11%]" />
              <col className="w-[21%]" />
            </colgroup>
            <thead>
              <tr className="whitespace-nowrap bg-[#e7f2f8] text-[0.64rem] font-semibold uppercase tracking-wide text-[#5c7384] dark:bg-[#1a2c38] dark:text-[var(--text-faint)]">
                <th className="border px-2 py-1.5 text-left font-semibold">Date</th>
                <th className="border px-2 py-1.5 text-left font-semibold">Day</th>
                <th className="border px-2 py-1.5 text-center font-semibold">Sts</th>
                <th className="border bg-[#d9f3e2] px-2 py-1.5 text-center font-semibold text-[#1f7a45] dark:bg-[#1c3d32] dark:text-[#8ed4aa]">Basic</th>
                <th className="border bg-[#d6e6f8] px-2 py-1.5 text-center font-semibold text-[#24598a] dark:bg-[#1a3044] dark:text-[#9ec4e8]">Normal OT</th>
                <th className="border bg-[#d6e6f8] px-2 py-1.5 text-center font-semibold text-[#24598a] dark:bg-[#1a3044] dark:text-[#9ec4e8]">Off day OT</th>
                <th className="border bg-[#e6e0f6] px-2 py-1.5 text-center font-semibold text-[#5b4d86] dark:bg-[#2c2844] dark:text-[#c4b6e8]">Holiday OT</th>
                <th className="border bg-[#f8efc4] px-2 py-1.5 text-center font-semibold text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#e6d48a]">Inc (AED)</th>
                <th className="border px-2 py-1.5 text-right font-semibold">Remarks</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => {
                const weekly = worker.offday != null && line.weekday === worker.offday;
                const absent = read(line.basic) === 0;
                return (
                  <tr key={line.date} className={weekly ? "bg-[#fbf6e4] dark:bg-[#2a2618]" : undefined}>
                    <td className="border px-2 py-1 tnum">{String(line.dom).padStart(2, "0")}</td>
                    <td className="border px-2 py-1">{DAY[line.weekday]}</td>
                    <td className="border px-2 py-1 text-center text-[var(--text-soft)]">P</td>
                    <Cell value={line.basic} label={`Basic ${line.date}`} onChange={(value) => patch(line.date, "basic", value)} />
                    <Cell value={line.ot} label={`Normal OT ${line.date}`} onChange={(value) => patch(line.date, "ot", value)} />
                    <Cell value={line.offOt} label={`Off day OT ${line.date}`} onChange={(value) => patch(line.date, "offOt", value)} />
                    <Cell value={line.holidayOt} label={`Holiday OT ${line.date}`} onChange={(value) => patch(line.date, "holidayOt", value)} />
                    <Cell value={line.incentive} label={`Incentive ${line.date}`} onChange={(value) => patch(line.date, "incentive", value)} />
                    <td className="border px-2 py-1 text-right text-[0.68rem] tracking-wide text-[#8aa0b0]">{weekly ? "WEEKLY OFF" : absent ? "ABSENT" : ""}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-[#e7f2f8] font-semibold dark:bg-[#1a2c38]">
                <td className="border px-2 py-1.5 text-center uppercase tracking-wide" colSpan={3}>Total</td>
                <td className="border bg-[#d9f3e2] px-2 py-1.5 text-center text-[#1f7a45] tnum dark:bg-[#1c3d32] dark:text-[#8ed4aa]">{text(basic)}</td>
                <td className="border bg-[#d6e6f8] px-2 py-1.5 text-center tnum dark:bg-[#1a3044]">{text(otTotal)}</td>
                <td className="border bg-[#d6e6f8] px-2 py-1.5 text-center tnum dark:bg-[#1a3044]">{offTotal ? text(offTotal) : ""}</td>
                <td className="border bg-[#e6e0f6] px-2 py-1.5 text-center tnum dark:bg-[#2c2844]">{holidayTotal ? text(holidayTotal) : ""}</td>
                <td className="border bg-[#f8efc4] px-2 py-1.5 text-center tnum dark:bg-[#3d3420]">{incentive ? text(incentive) : ""}</td>
                <td className="border" />
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="mx-4 mt-3 grid border-t border-l sm:grid-cols-4">
          <Total label="Total basic hours" value={text(basic)} tone="text-[#1f7a45] dark:text-[#8ed4aa]" />
          <Total label="Total overtime hours" value={text(overtime)} tone="text-[#24598a] dark:text-[#9ec4e8]" />
          <Total label="Overall total hours" value={text(basic + overtime)} tone="text-[#1f7a45] dark:text-[#8ed4aa]" wash="bg-[#eef8f1] dark:bg-[#152820]" />
          <Total label="Incentives (AED)" value={incentive ? text(incentive) : "—"} />
        </div>

        <div className="mx-4 mt-8 grid gap-10 sm:grid-cols-2">
          <p className="border-t pt-2 text-center text-[0.68rem] uppercase tracking-wide text-[var(--text-faint)]">Checked by — site supervisor</p>
          <p className="border-t pt-2 text-center text-[0.68rem] uppercase tracking-wide text-[var(--text-faint)]">Approved by — project manager</p>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t px-4 py-2.5 text-[0.68rem] text-[var(--text-soft)]">
          <span className="flex flex-wrap gap-3">
            <Swatch className="bg-[#d9f3e2] dark:bg-[#1c3d32]" label="Worked" />
            <Swatch className="bg-[#d6e6f8] dark:bg-[#1a3044]" label="Overtime" />
            <Swatch className="bg-[#fbf6e4] dark:bg-[#2a2618]" label="Weekly off" />
            <Swatch className="bg-[#e6e0f6] dark:bg-[#2c2844]" label="Public holiday" />
            <Swatch className="bg-[#f8d6d6] dark:bg-[#3d2226]" label="Absent" />
          </span>
          <span>Basic & OT carry to Payroll (OT is paid the following month) · Incentives in AED</span>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="border-b border-r px-3 py-2">
      <p className="text-[0.62rem] font-semibold uppercase tracking-wide text-[#7e94a4] dark:text-[var(--text-faint)]">{label}</p>
      <p className={`mt-0.5 text-[0.92rem] font-semibold ${accent ? "text-[#1f7a45] dark:text-[#8ed4aa]" : ""}`}>{value}</p>
    </div>
  );
}

function Cell({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <td className="border p-0">
      <input
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputMode="decimal"
        className="h-7 w-full bg-transparent px-1 text-center tnum outline-none"
      />
    </td>
  );
}

function Total({ label, value, tone, wash }: { label: string; value: string; tone?: string; wash?: string }) {
  return (
    <div className={`border-b border-r px-3 py-3 ${wash ?? ""}`}>
      <p className="text-[0.62rem] font-semibold uppercase tracking-wide text-[#7e94a4] dark:text-[var(--text-faint)]">{label}</p>
      <p className={`mt-1 text-[1.35rem] font-semibold tnum ${tone ?? ""}`}>{value}</p>
    </div>
  );
}

function Swatch({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`size-2.5 rounded-sm border ${className}`} />
      {label}
    </span>
  );
}
