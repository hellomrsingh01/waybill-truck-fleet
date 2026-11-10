import Link from "next/link";
import { Banknote, CalendarOff, ChevronLeft, ChevronRight, Clock, Percent, Users, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Table, Th, Td, Tr, PageHeader } from "@/components/ui/primitives";
import { StatTile } from "@/components/ui/stat";
import { ExportButton, FilterChips, SearchBox, SelectFilter } from "@/components/ui/toolbar";
import { fullDate, isoDate, num, shortDate } from "@/lib/format";
import { MONTHS } from "@/lib/options";
import { canWriteOps } from "@/lib/roles";
import { AttendanceSheet, type DayMark, type SheetWorker } from "./sheet";
import { SingleEntry, type EntryWorker } from "./entry";

export const dynamic = "force-dynamic";

const MONTH = new Map(MONTHS.map((o) => [Number(o.value), o.label]));
const NAT: Record<string, string> = {
  india: "IN", indian: "IN", pakistan: "PK", pakistani: "PK",
  bangladesh: "BD", nepal: "NP", nepali: "NP", philippines: "PH", filipino: "PH",
  "sri lanka": "LK", uae: "AE", emirati: "AE", egypt: "EG", egyptian: "EG",
  jordan: "JO", syria: "SY", sudan: "SD", ethiopia: "ET", kenya: "KE",
};

type Mark = Exclude<DayMark, null>;

function title(value: string | null) {
  const raw = (value ?? "").trim();
  if (!raw) return "—";
  return raw.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function natCode(value: string | null) {
  const raw = (value ?? "").trim();
  if (!raw) return "—";
  if (raw.length <= 3) return raw.toUpperCase();
  return NAT[raw.toLowerCase()] ?? raw.slice(0, 2).toUpperCase();
}

function shiftMonth(year: number, month: number, by: number) {
  const date = new Date(Date.UTC(year, month - 1 + by, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

function bounds(year: number, month: number) {
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = `${year}-${String(month).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
  const prev = shiftMonth(year, month, -1);
  const prevLast = new Date(Date.UTC(prev.year, prev.month, 0)).getUTCDate();
  const prevStart = `${prev.year}-${String(prev.month).padStart(2, "0")}-01`;
  const prevEnd = `${prev.year}-${String(prev.month).padStart(2, "0")}-${String(prevLast).padStart(2, "0")}`;
  const days = Array.from({ length: last }, (_, i) => {
    const dom = i + 1;
    const date = `${year}-${String(month).padStart(2, "0")}-${String(dom).padStart(2, "0")}`;
    const weekday = new Date(Date.UTC(year, month - 1, dom)).getUTCDay();
    return { date, weekday, dom };
  });
  return { start, end, prevStart, prevEnd, days };
}

export default async function TimesheetsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; tab?: string; view?: string; q?: string; nat?: string }>;
}) {
  const params = await searchParams;
  const today = isoDate();
  const [ty, tm] = today.split("-").map(Number);
  const match = /^(\d{4})-(\d{2})$/.exec(params.month ?? "");
  const year = match ? Number(match[1]) : ty;
  const month = match ? Number(match[2]) : tm;
  const safeMonth = month >= 1 && month <= 12 ? month : tm;
  const safeYear = year >= 2000 && year <= 2100 ? year : ty;
  const requestedTab = params.tab === "entry" || params.tab === "daily" ? params.tab : "sheet";
  const { start, end, prevStart, prevEnd, days } = bounds(safeYear, safeMonth);
  const label = `${MONTH.get(safeMonth) ?? safeMonth} ${safeYear}`;
  const short = (MONTH.get(safeMonth) ?? "").slice(0, 3).toUpperCase();

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  const canWrite = canWriteOps(me?.role);
  const tab = requestedTab === "entry" && !canWrite ? "sheet" : requestedTab;
  const [{ data: drivers }, { data: salaries }, { data: marks }, { data: offdays }, { data: projects }, { data: vehicles }, { data: tenant }, { data: sheets }] = await Promise.all([
    supabase.from("drivers").select("id, code, full_name, nationality, position, employee_type, status").is("deleted_at", null).neq("status", "terminated").order("code"),
    supabase.from("salary_configs").select("driver_id, hourly_rate, overtime_multiplier, holiday_multiplier").is("deleted_at", null),
    supabase.from("timesheet_days").select("driver_id, worked_on, kind, hours, ot_hours, offday_ot_hours, holiday_ot_hours, incentive").is("deleted_at", null).gte("worked_on", prevStart).lte("worked_on", end),
    supabase.from("timesheet_offdays").select("driver_id, weekday").is("deleted_at", null),
    supabase.from("projects").select("id, code, name").is("deleted_at", null).order("code"),
    supabase.from("vehicles").select("id, code, plate").is("deleted_at", null).order("code"),
    supabase.from("tenants").select("name").single(),
    supabase.from("timesheet_sheets").select("driver_id, project_id, vehicle_id, area").eq("year", safeYear).eq("month", safeMonth).is("deleted_at", null),
  ]);

  const salaryOf = new Map((salaries ?? []).map((row) => [row.driver_id, row]));
  const offOf = new Map((offdays ?? []).map((row) => [row.driver_id, row.weekday]));
  const marksOf = new Map<string, NonNullable<typeof marks>>();
  for (const row of marks ?? []) {
    const list = marksOf.get(row.driver_id) ?? [];
    list.push(row);
    marksOf.set(row.driver_id, list);
  }

  const roster: SheetWorker[] = (drivers ?? []).map((driver) => {
    const salary = salaryOf.get(driver.id);
    const onPayroll = Boolean(salary);
    const hourly = Number(salary?.hourly_rate ?? 0);
    const otMul = Number(salary?.overtime_multiplier ?? 1.25);
    const holMul = Number(salary?.holiday_multiplier ?? 1.5);
    const offday = offOf.get(driver.id) ?? null;
    const rows = marksOf.get(driver.id) ?? [];
    const byDate = new Map(rows.map((row) => [row.worked_on, row]));
    const onLeave = driver.status === "on_leave";

    const sheetDays = days.map((day) => {
      const row = byDate.get(day.date);
      let mark: DayMark = null;
      if (row) mark = row.kind as Mark;
      else if (onLeave) mark = "vacation";
      else if (offday != null && day.weekday === offday) mark = "off";
      return { ...day, mark, hours: Number(row?.hours ?? 0) };
    });

    const inMonth = rows.filter((row) => row.worked_on >= start && row.worked_on <= end);
    const prev = rows.filter((row) => row.worked_on >= prevStart && row.worked_on <= prevEnd);
    const pay = (list: typeof prev, field: "ot_hours" | "offday_ot_hours" | "holiday_ot_hours", mul: number) =>
      onPayroll ? list.reduce((sum, row) => sum + Number(row[field]) * hourly * mul, 0) : 0;
    const basic = onPayroll ? inMonth.reduce((sum, row) => sum + Number(row.hours) * hourly, 0) : 0;
    const incentive = onPayroll ? inMonth.reduce((sum, row) => sum + Number(row.incentive), 0) : 0;
    const normalOt = pay(prev, "ot_hours", otMul);
    const offdayOt = pay(prev, "offday_ot_hours", otMul);
    const holidayOt = pay(prev, "holiday_ot_hours", holMul);

    return {
      id: driver.id,
      code: driver.code,
      name: driver.full_name,
      trade: driver.position || driver.employee_type || "Driver",
      nat: natCode(driver.nationality),
      status: driver.status,
      onPayroll,
      rate: onPayroll ? hourly : null,
      offday,
      days: sheetDays,
      basic,
      normalOt,
      offdayOt,
      holidayOt,
      incentive,
      net: basic + normalOt + offdayOt + holidayOt + incentive,
    };
  });

  const needle = (params.q ?? "").trim().toLowerCase();
  const shown = roster.filter((worker) => {
    if (params.view === "active" && worker.status !== "active") return false;
    if (params.view === "vacation" && worker.status !== "on_leave") return false;
    if (params.nat && worker.nat !== params.nat) return false;
    if (!needle) return true;
    return [worker.name, worker.code, worker.trade, worker.nat].some((v) => v.toLowerCase().includes(needle));
  });

  const active = roster.filter((worker) => worker.status === "active").length;
  const vacation = roster.filter((worker) => worker.status === "on_leave").length;
  const dayShifts = roster.reduce((sum, worker) => sum + worker.days.filter((day) => {
    const stored = (marksOf.get(worker.id) ?? []).some((row) => row.worked_on === day.date && row.kind === "full");
    return stored;
  }).length, 0);
  const manHours = roster.reduce((sum, worker) => sum + worker.days.reduce((inner, day) => inner + day.hours, 0), 0);
  const attendance = roster.length
    ? roster.reduce((sum, worker) => {
        const scheduled = worker.days.filter((day) => worker.offday == null || day.weekday !== worker.offday).length;
        const full = worker.days.filter((day) => day.mark === "full").length;
        return sum + (scheduled ? (full / scheduled) * 100 : 0);
      }, 0) / roster.length
    : 0;
  const basic = roster.reduce((sum, worker) => sum + worker.basic, 0);
  const net = roster.reduce((sum, worker) => sum + worker.net, 0);
  const nats = [...new Set(roster.map((worker) => worker.nat).filter((code) => code !== "—"))].sort();
  const nationOf = new Map((drivers ?? []).map((driver) => [driver.id, driver.nationality]));
  const sheetOf = new Map((sheets ?? []).map((row) => [row.driver_id, row]));
  const entryWorkers: EntryWorker[] = roster.map((worker) => {
    const rows = marksOf.get(worker.id) ?? [];
    const byDate = new Map(rows.map((row) => [row.worked_on, row]));
    const head = sheetOf.get(worker.id);
    return {
      id: worker.id,
      code: worker.code,
      name: worker.name,
      trade: worker.trade,
      nationality: title(nationOf.get(worker.id) ?? null),
      rate: worker.rate,
      offday: worker.offday,
      saved: rows.some((row) => row.worked_on >= start && row.worked_on <= end) || Boolean(head),
      projectId: head?.project_id ?? "",
      vehicleId: head?.vehicle_id ?? "",
      area: head?.area ?? "",
      days: days.map((day) => {
        const row = byDate.get(day.date);
        return {
          ...day,
          hours: Number(row?.hours ?? 0),
          ot: Number(row?.ot_hours ?? 0),
          offOt: Number(row?.offday_ot_hours ?? 0),
          holidayOt: Number(row?.holiday_ot_hours ?? 0),
          incentive: Number(row?.incentive ?? 0),
        };
      }),
    };
  });

  const prev = shiftMonth(safeYear, safeMonth, -1);
  const next = shiftMonth(safeYear, safeMonth, 1);
  const monthHref = (y: number, m: number) => {
    const q = new URLSearchParams();
    q.set("month", `${y}-${String(m).padStart(2, "0")}`);
    if (tab !== "sheet") q.set("tab", tab);
    if (params.view) q.set("view", params.view);
    if (params.q) q.set("q", params.q);
    if (params.nat) q.set("nat", params.nat);
    return `/timesheets?${q.toString()}`;
  };

  const csv = shown.map((worker) => {
    const row: Record<string, unknown> = {
      emp_no: worker.code,
      name: worker.name,
      trade: worker.trade,
      nat: worker.nat,
      rate: worker.rate ?? "",
      basic: worker.basic,
      normal_ot: worker.normalOt,
      offday_ot: worker.offdayOt,
      holiday_ot: worker.holidayOt,
      incentive: worker.incentive,
      net: worker.net,
    };
    for (const day of worker.days) row[`d${day.date.slice(8)}`] = day.mark === "vacation" ? "V" : day.mark ?? "";
    return row;
  });

  const daily = days.map((day) => {
    const cells = shown.map((worker) => worker.days.find((item) => item.date === day.date)!);
    return {
      ...day,
      full: cells.filter((cell) => cell.mark === "full").length,
      off: cells.filter((cell) => cell.mark === "off").length,
      absent: cells.filter((cell) => cell.mark === "absent").length,
      vacation: cells.filter((cell) => cell.mark === "vacation").length,
      hours: cells.reduce((sum, cell) => sum + cell.hours, 0),
    };
  });

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="HR · Workforce"
        title="Timesheets"
        subtitle={`${num(roster.length)} ${roster.length === 1 ? "worker" : "workers"} on the ${label} sheet · ${num(active)} active`}
        action={
          <>
            <div className="flex h-9 items-center rounded-md border bg-[var(--surface)]">
              <Link href={monthHref(prev.year, prev.month)} className="grid h-9 w-8 place-items-center text-[var(--text-soft)] hover:text-[var(--text)]" aria-label="Previous month">
                <ChevronLeft className="size-4" />
              </Link>
              <span className="min-w-[8.5rem] text-center text-[0.85rem] font-medium">{label}</span>
              <Link href={monthHref(next.year, next.month)} className="grid h-9 w-8 place-items-center text-[var(--text-soft)] hover:text-[var(--text)]" aria-label="Next month">
                <ChevronRight className="size-4" />
              </Link>
            </div>
            <ExportButton rows={csv} filename={`timesheet-${safeYear}-${String(safeMonth).padStart(2, "0")}`} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <StatTile label="Workers on sheet" value={roster.length} format="int" hint="drivers · operators · trades" icon={<Users className="size-4" />} />
        <StatTile label={`Man-hours · ${short}`} value={manHours} format="int" hint={`${num(dayShifts)} day-shifts logged`} icon={<Clock className="size-4" />} delay={0.04} />
        <StatTile label="Avg attendance" value={attendance} format="pct" hint="of scheduled days" icon={<Percent className="size-4" />} delay={0.08} />
        <StatTile label="On vacation" value={vacation} format="int" hint="carried as leave" icon={<CalendarOff className="size-4" />} delay={0.12} />
        <StatTile label="Basic payroll" value={basic} format="money" hint={`AED · ${label}`} icon={<Banknote className="size-4" />} delay={0.16} />
        <StatTile label="Net payable" value={net} format="money" hint="AED · to Payroll, before deductions" icon={<Wallet className="size-4" />} delay={0.2} />
      </div>

      <div className="mt-4 inline-flex gap-1 rounded-lg border bg-[var(--surface)] p-1">
        {[
          { key: "sheet", label: "Attendance sheet", count: roster.length },
          ...(canWrite ? [{ key: "entry", label: "Single entry" }] : []),
          { key: "daily", label: "Daily totals" },
        ].map((item) => {
          const on = tab === item.key;
          return (
            <Link
              key={item.key}
              href={item.key === "sheet" ? monthHref(safeYear, safeMonth) : `${monthHref(safeYear, safeMonth)}&tab=${item.key}`}
              className={`rounded-md px-3 py-1.5 text-[0.85rem] font-medium ${on ? "bg-brand-600 text-white" : "text-[var(--text-soft)] hover:text-[var(--text)]"}`}
            >
              {item.label}
              {item.count != null ? <span className={`ml-1.5 tnum ${on ? "opacity-80" : "opacity-60"}`}>{item.count}</span> : null}
            </Link>
          );
        })}
      </div>

      {tab === "sheet" ? (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <SearchBox placeholder="Search worker, EMP no, trade…" />
            <FilterChips options={[
              { key: "all", label: "All", count: roster.length },
              { key: "active", label: "Active", count: active },
              { key: "vacation", label: "On vacation", count: vacation },
            ]} />
            <SelectFilter param="nat" allLabel="All nationalities" options={nats.map((code) => ({ value: code, label: code }))} />
          </div>
          <AttendanceSheet
            workers={shown}
            days={days}
            net={shown.reduce((sum, worker) => sum + worker.net, 0)}
            title={`Timesheet — ${label}`}
            range={`${shortDate(start)} → ${fullDate(end)} · hours per day`}
            readOnly={!canWrite}
          />
        </>
      ) : null}

      {tab === "entry" ? (
        <SingleEntry
          key={`${safeYear}-${safeMonth}`}
          company={tenant?.name ?? "Timesheet"}
          monthLabel={label}
          year={safeYear}
          month={safeMonth}
          workers={entryWorkers}
          projects={(projects ?? []).map((project) => ({ id: project.id, label: `${project.code} · ${project.name}` }))}
          vehicles={(vehicles ?? []).map((vehicle) => ({ id: vehicle.id, label: vehicle.plate ? `${vehicle.code} · ${vehicle.plate}` : vehicle.code }))}
        />
      ) : null}

      {tab === "daily" ? (
        <Card className="mt-4 overflow-hidden">
          <Table>
            <thead>
              <tr>
                <Th>Date</Th>
                <Th align="right">Full day</Th>
                <Th align="right">Off day</Th>
                <Th align="right">Absent</Th>
                <Th align="right">On vacation</Th>
                <Th align="right">Hours</Th>
              </tr>
            </thead>
            <tbody>
              {daily.map((day) => (
                <Tr key={day.date}>
                  <Td>{day.dom} {short}</Td>
                  <Td align="right" className="tnum">{day.full}</Td>
                  <Td align="right" className="tnum">{day.off}</Td>
                  <Td align="right" className="tnum">{day.absent}</Td>
                  <Td align="right" className="tnum">{day.vacation}</Td>
                  <Td align="right" className="tnum">{num(day.hours, 1)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : null}
    </div>
  );
}
