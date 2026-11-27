import Link from "next/link";
import {
  TrendingUp, Wallet, Route as RouteIcon, AlertTriangle, Clock,
  Truck, ReceiptText, ShieldAlert, Fuel, ArrowUpRight,
  Plus, FileSignature, History, Sparkles, Coins,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Badge, Table, Th, Td, Tr, Empty } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { TripStateBadge, LIVE_STATES, TRIP_STATES, STATE_LABEL, stateIndex } from "@/components/ui/trip-state";
import { PeriodFilter, type PeriodKey } from "./period-filter";
import { DayStatusFilter, DaysWithTrips } from "./day-status";
import { FilterChips } from "@/components/ui/toolbar";
import { MarginChart, type Point } from "@/components/charts/margin-chart";
import { money, num, shortDate, fullDate, relative, pct, isoDate, monthStart, daysAgo } from "@/lib/format";
import { Button } from "@/components/ui/primitives";
import { canAccessPath, canCreateTrip, canWriteOps, hidesMoney, isAccountant, isDriver, isMechanic } from "@/lib/roles";
import { planHasFeature } from "@/lib/plans";

export const dynamic = "force-dynamic";

type PresetKey = Exclude<PeriodKey, "custom">;

const PERIOD: Record<PresetKey, { tile: string; hint: string; chart: string }> = {
  mtd: { tile: "MTD", hint: "this month", chart: "Weekly, this month" },
  "7d": { tile: "7 days", hint: "these 7 days", chart: "Weekly, last 7 days" },
  "30d": { tile: "30 days", hint: "these 30 days", chart: "Weekly, last 30 days" },
  "90d": { tile: "90 days", hint: "these 90 days", chart: "Weekly, last 90 days" },
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function resolveRange(
  range: string | undefined,
  fromParam: string | undefined,
  toParam: string | undefined,
  now: Date,
): { key: PeriodKey; from: string; to: string } {
  if (fromParam && toParam && ISO_DATE.test(fromParam) && ISO_DATE.test(toParam)) {
    const from = fromParam <= toParam ? fromParam : toParam;
    const to = fromParam <= toParam ? toParam : fromParam;
    return { key: "custom", from, to };
  }
  const key: PresetKey =
    range === "7d" || range === "30d" || range === "90d" ? range : "mtd";
  const to = isoDate(now);
  const from =
    key === "7d" ? daysAgo(6, now)
    : key === "30d" ? daysAgo(29, now)
    : key === "90d" ? daysAgo(89, now)
    : monthStart(now);
  return { key, from, to };
}

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string; day?: string; stage?: string }>;
}) {
  const { range, from: fromParam, to: toParam, day: dayParam, stage: stageParam } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const now = new Date();
  const today = isoDate(now);
  const day = dayParam && ISO_DATE.test(dayParam) ? dayParam : today;
  const stages = new Set<string>([...TRIP_STATES, "cancelled"]);
  const stage = stageParam && stages.has(stageParam) ? stageParam : "all";
  const { key, from, to } = resolveRange(range, fromParam, toParam, now);
  const period = key === "custom"
    ? { tile: "Custom", hint: "in this range", chart: `Weekly, ${shortDate(from)} – ${shortDate(to)}` }
    : PERIOD[key];

  const [
    { data: summary },
    { data: live },
    { data: vehicles },
    { data: margins },
    { data: anomalies },
    { data: expiring },
    { data: pipeline },
    { data: activity },
    { data: monthCosts },
    { data: dayTrips },
    { data: plannedDates },
    { data: me },
    { data: tenant },
  ] = await Promise.all([
    supabase.rpc("dashboard_summary", { p_from: from, p_to: to }),
    supabase
      .from("trip_margin")
      .select("id, trip_no, state, origin, destination, planned_for, agreed_rate")
      .in("state", [...LIVE_STATES])
      .order("planned_for", { ascending: false })
      .limit(8),
    supabase
      .from("vehicles")
      .select("id, code, plate, status, kind, odometer")
      .is("deleted_at", null)
      .eq("kind", "truck")
      .order("code"),
    supabase
      .from("trip_margin")
      .select("planned_for, revenue, margin")
      .gte("planned_for", from)
      .lte("planned_for", to)
      .order("planned_for"),
    supabase
      .from("fuel_logs")
      .select("id, filled_at, litres, l_per_100km, variance_pct, anomaly_note, vehicle_id")
      .eq("is_anomaly", true)
      .is("deleted_at", null)
      .order("filled_at", { ascending: false })
      .limit(4),
    supabase
      .from("document_expiries")
      .select("id, doc_type, subject, expires_on, days_left, state, owner_kind")
      .in("state", ["expiring", "expired"])
      .order("expires_on"),
    supabase
      .from("quotation_pipeline")
      .select("id, quote_no, customer_name, total, status, days_left, is_expiring")
      .eq("status", "sent")
      .order("valid_until"),
    supabase
      .from("audit_log")
      .select("id, table_name, action, actor_name, at, changed")
      .order("at", { ascending: false })
      .limit(9),
    supabase
      .from("expenses")
      .select("base_amount")
      .eq("status", "approved")
      .is("deleted_at", null)
      .gte("spent_on", from)
      .lte("spent_on", to),
    supabase
      .from("trip_margin")
      .select("id, trip_no, state, origin, destination, vehicle_code, driver_name, awaiting_approval")
      .eq("planned_for", day)
      .order("trip_no"),
    supabase
      .from("trip_margin")
      .select("planned_for")
      .gte("planned_for", from)
      .lte("planned_for", to)
      .not("planned_for", "is", null),
    user
      ? supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("tenants").select("plan").maybeSingle(),
  ]);

  const s = (summary ?? {}) as Record<string, number>;
  const plan = tenant?.plan;
  const driver = isDriver(me?.role);
  const mechanic = isMechanic(me?.role);
  const accountant = isAccountant(me?.role);
  const officeDash = !driver && !mechanic;
  const showRate = !hidesMoney(me?.role);
  const canWrite = canWriteOps(me?.role);
  const showAssistant = planHasFeature(plan, "assistant");
  const papers = (expiring ?? []).filter((d) => !mechanic || d.owner_kind === "vehicle");
  const pipelineValue = (pipeline ?? []).reduce((a, q) => a + Number(q.total ?? 0), 0);
  const costsThisMonth = (monthCosts ?? []).reduce((a, e) => a + Number(e.base_amount ?? 0), 0);

  const ACTION_LABEL: Record<string, string> = {
    insert: "created", update: "edited", void: "voided", restore: "restored",
  };

  // Roll the 90 days up into weeks so the chart reads as a trend, not noise.
  const byWeek = new Map<string, Point>();
  (margins ?? []).forEach((m) => {
    if (!m.planned_for) return;
    const d = new Date(m.planned_for);
    const monday = new Date(d);
    monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const key = isoDate(monday);
    const row = byWeek.get(key) ?? {
      label: monday.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
      revenue: 0,
      margin: 0,
    };
    row.revenue += Number(m.revenue ?? 0);
    row.margin += Number(m.margin ?? 0);
    byWeek.set(key, row);
  });
  const chart = [...byWeek.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v);

  const busyDays = new Map<string, number>();
  for (const row of plannedDates ?? []) {
    if (!row.planned_for) continue;
    busyDays.set(row.planned_for, (busyDays.get(row.planned_for) ?? 0) + 1);
  }
  const daysWithTrips = [...busyDays.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, 12)
    .map(([date, count]) => ({ date, label: shortDate(date), count }));

  const dayRows = dayTrips ?? [];
  const dayCounts = new Map<string, number>();
  for (const trip of dayRows) {
    const state = trip.state ?? "created";
    dayCounts.set(state, (dayCounts.get(state) ?? 0) + 1);
  }
  const dayOptions = [
    { key: "all", label: "All", count: dayRows.length },
    ...[...TRIP_STATES, "cancelled" as const]
      .filter((state) => (dayCounts.get(state) ?? 0) > 0 || state === stage)
      .map((state) => ({ key: state, label: STATE_LABEL[state] ?? state, count: dayCounts.get(state) ?? 0 })),
  ];
  const dayShown = stage === "all" ? dayRows : dayRows.filter((trip) => (trip.state ?? "created") === stage);
  const dayLeftYard = dayRows.filter((trip) => trip.state !== "cancelled" && stateIndex(trip.state ?? "") >= stateIndex("in_transit")).length;
  const dayDelivered = dayRows.filter((trip) => trip.state !== "cancelled" && stateIndex(trip.state ?? "") >= stateIndex("delivered")).length;

  const marginPct = s.revenue ? (s.margin / s.revenue) * 100 : 0;
  const vehicleMap = new Map((vehicles ?? []).map((v) => [v.id, v]));

  const STATUS_TONE: Record<string, "good" | "brand" | "warn" | "neutral" | "crit"> = {
    available: "good",
    on_trip: "brand",
    workshop: "warn",
    idle: "neutral",
    out_of_service: "crit",
  };

  return (
    <div className="mx-auto max-w-[1400px]">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1.5">
            {driver ? "Driver" : mechanic ? "Workshop" : accountant ? "Accounts" : "Operations"} ·{" "}
            {now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1 className="font-display text-[2.1rem] font-bold leading-none tracking-[-0.015em]">
            {driver ? "Your trips" : mechanic ? "Garage" : accountant ? "The books" : "Command centre"}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {showAssistant ? (
          <Link href="/assistant">
            <Button variant="secondary">
              <Sparkles className="size-3.5" /> Ask
            </Button>
          </Link>
          ) : null}
          {officeDash && canWrite ? (
          <Link href="/quotations">
            <Button variant="secondary">
              <FileSignature className="size-3.5" /> Quote
            </Button>
          </Link>
          ) : null}
          {canWrite ? (
          <Link href="/fuel">
            <Button variant="secondary">
              <Fuel className="size-3.5" /> Log fuel
            </Button>
          </Link>
          ) : null}
          {canCreateTrip(me?.role) ? (
          <Link href="/trips">
            <Button variant="primary">
              <Plus className="size-3.5" /> New trip
            </Button>
          </Link>
          ) : null}
        </div>
      </div>

      <Card className="mb-4">
        <CardHeader
          title="Day's progress"
          subtitle={
            dayRows.length
              ? `${fullDate(day)} · ${num(dayLeftYard)} of ${num(dayRows.length)} have left the yard · ${num(dayDelivered)} delivered or further`
              : `${fullDate(day)} · no trips planned`
          }
          action={<DayStatusFilter day={day} today={today} />}
        />
        <div className="space-y-3 px-5 py-3">
          <DaysWithTrips days={daysWithTrips} active={day} />
          <FilterChips param="stage" options={dayOptions} />
        </div>
        {dayRows.length === 0 ? (
          <Empty
            title="No trips on this day"
            hint={daysWithTrips.length ? "Pick one of the days above. Those are the days in this range that have trips." : "No trips were planned in this date range."}
          />
        ) : dayShown.length ? (
          <Table>
            <thead>
              <tr>
                <Th>Trip</Th>
                <Th>Route</Th>
                <Th>Truck</Th>
                <Th>Driver</Th>
                <Th>State</Th>
              </tr>
            </thead>
            <tbody>
              {dayShown.map((trip) => (
                <Tr key={trip.id}>
                  <Td>
                    <Link href={`/trips/${trip.id}`} className="font-mono text-[0.8rem] font-medium text-brand-600 hover:underline dark:text-brand-300">
                      {trip.trip_no}
                    </Link>
                    {trip.awaiting_approval ? (
                      <span className="block text-[0.72rem] text-warn-600 dark:text-warn-300">Held for a rate</span>
                    ) : null}
                  </Td>
                  <Td>
                    {trip.origin} <span className="text-[var(--text-faint)]">→</span> {trip.destination}
                  </Td>
                  <Td className="font-mono text-[0.8rem]">{trip.vehicle_code ?? "—"}</Td>
                  <Td>{trip.driver_name ?? "—"}</Td>
                  <Td><TripStateBadge state={trip.state ?? "created"} /></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty title="Nothing in this stage" hint="Pick another stage, or another day." />
        )}
      </Card>

      <div className="mb-4">
        <p className="eyebrow mb-1.5">Dashboard period</p>
        <p className="mb-2 text-[0.8rem] text-[var(--text-soft)]">
          Filters the figures, chart and totals below
        </p>
        <PeriodFilter active={key} from={from} to={to} />
      </div>

      {/* Headline figures */}
      {!officeDash ? (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="On the road"
          value={s.active_trips ?? 0}
          format="int"
          tone="brand"
          icon={<RouteIcon className="size-4" />}
          hint={driver ? "Your trips still live" : "Trucks still out"}
          delay={0}
        />
        <StatTile
          label={`Trips · ${period.tile}`}
          value={s.trip_count ?? 0}
          format="int"
          icon={<Truck className="size-4" />}
          hint={driver ? `Assigned to you ${period.hint}` : `Planned ${period.hint}`}
          delay={0.05}
        />
        <StatTile
          label="Papers expiring"
          value={mechanic ? papers.length : (s.docs_expiring ?? 0) + (s.docs_expired ?? 0)}
          format="int"
          tone={(s.docs_expired ?? 0) ? "crit" : (s.docs_expiring ?? 0) ? "warn" : "good"}
          icon={<ShieldAlert className="size-4" />}
          hint={driver ? "Your documents" : "Fleet papers"}
          delay={0.1}
        />
        <StatTile
          label="Fuel outside baseline"
          value={s.fuel_anomalies ?? 0}
          format="int"
          tone={(s.fuel_anomalies ?? 0) ? "crit" : "good"}
          icon={<Fuel className="size-4" />}
          hint={driver ? `Your fills ${period.hint}` : `Fills ${period.hint}`}
          delay={0.15}
        />
      </div>
      ) : (
      <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile
          label={`Revenue · ${period.tile}`}
          value={s.revenue ?? 0}
          format="money"
          icon={<TrendingUp className="size-4" />}
          hint={`${num(s.trip_count)} trips ${period.hint}`}
          delay={0}
        />
        <StatTile
          label={`Gross margin · ${period.tile}`}
          value={s.margin ?? 0}
          format="money"
          tone={(s.margin ?? 0) >= 0 ? "good" : "crit"}
          icon={<Wallet className="size-4" />}
          hint={`${pct(marginPct)} of revenue · before overheads`}
          delay={0.05}
        />
        <StatTile
          label="On the road"
          value={s.active_trips ?? 0}
          format="int"
          tone="brand"
          icon={<RouteIcon className="size-4" />}
          hint={`${num(s.vehicles_on_trip)} of ${num(s.vehicles_total)} vehicles out`}
          delay={0.1}
        />
        <StatTile
          label="Outstanding"
          value={s.outstanding ?? 0}
          format="money"
          icon={<ReceiptText className="size-4" />}
          hint={
            s.overdue ? (
              <span className="text-crit-500 dark:text-crit-300">
                {money(s.overdue)} overdue
              </span>
            ) : (
              "Nothing overdue"
            )
          }
          delay={0.15}
        />
        <StatTile
          label="Detention billed"
          value={s.detention_billed ?? 0}
          format="money"
          tone="good"
          icon={<Clock className="size-4" />}
          hint="Recovered from waiting time"
          delay={0.2}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label={`Costs · ${period.tile}`} value={costsThisMonth} format="money"
          icon={<Coins className="size-4" />} hint={`Approved spend ${period.hint}`} delay={0.22}
        />
        <StatTile
          label="Out for response" value={pipelineValue} format="money" tone="brand"
          icon={<FileSignature className="size-4" />}
          hint={`${num((pipeline ?? []).length)} quotations awaiting a decision`} delay={0.24}
        />
        <StatTile
          label="Drivers on strength" value={s.drivers_active ?? 0} format="int"
          icon={<Truck className="size-4" />} delay={0.26}
        />
        <StatTile
          label="Fuel outside baseline" value={s.fuel_anomalies ?? 0} format="int"
          tone={(s.fuel_anomalies ?? 0) ? "crit" : "good"}
          icon={<Fuel className="size-4" />} hint={`Fills ${period.hint}`} delay={0.28}
        />
      </div>
      </>
      )}

      {/* Chart + action queue */}
      {officeDash ? (
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <Reveal delay={0.25}>
          <Card className="h-full">
            <CardHeader
              title="Revenue and margin"
              subtitle={period.chart}
              action={
                <div className="flex items-center gap-3 text-[0.75rem] text-[var(--text-soft)]">
                  <span className="flex items-center gap-1.5">
                    <span className="h-0.5 w-4 rounded bg-brand-500" /> Revenue
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-0.5 w-4 rounded bg-good-500" /> Margin
                  </span>
                </div>
              }
            />
            {chart.length ? <MarginChart data={chart} /> : <Empty title="No trips yet" />}
          </Card>
        </Reveal>

        <Reveal delay={0.3}>
          <Card className="h-full">
            <CardHeader title="Needs attention" subtitle="Things waiting on a person" />
            <ul className="divide-y">
              {[
                {
                  href: "/expenses",
                  icon: ReceiptText,
                  label: "Expenses awaiting approval",
                  n: s.pending_expenses ?? 0,
                  tone: "warn" as const,
                },
                {
                  href: "/compliance",
                  icon: ShieldAlert,
                  label: "Documents expired",
                  n: s.docs_expired ?? 0,
                  tone: "crit" as const,
                },
                {
                  href: "/compliance",
                  icon: Clock,
                  label: "Documents expiring within 60 days",
                  n: s.docs_expiring ?? 0,
                  tone: "warn" as const,
                },
                {
                  href: "/fuel",
                  icon: Fuel,
                  label: "Fuel fills outside baseline",
                  n: s.fuel_anomalies ?? 0,
                  tone: "crit" as const,
                },
                {
                  href: "/partners",
                  icon: AlertTriangle,
                  label: "Unreceipted cash spend",
                  n: s.unreceipted ?? 0,
                  tone: "warn" as const,
                  money: true,
                },
              ].filter((row) => canAccessPath(me?.role, row.href, plan)).map((row) => (
                <li key={row.label + row.href}>
                  <Link
                    href={row.href}
                    className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-[var(--surface-sunk)]"
                  >
                    <row.icon className="size-4 shrink-0 text-[var(--text-faint)]" />
                    <span className="flex-1 text-[0.875rem]">{row.label}</span>
                    {row.n ? (
                      <Badge tone={row.tone}>
                        {row.money ? money(row.n) : num(row.n)}
                      </Badge>
                    ) : (
                      <Badge tone="good">Clear</Badge>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </Reveal>
      </div>
      ) : null}

      {/* Fleet board + live trips */}
      <div className={`mt-4 grid gap-4 ${driver ? "" : "lg:grid-cols-[1fr_1.4fr]"}`}>
        {driver ? null : (
        <Reveal delay={0.35}>
          <Card className="h-full">
            <CardHeader
              title="Fleet"
              subtitle={`${num(s.vehicles_on_trip)} of ${num(s.vehicles_total)} out`}
              action={
                <Link
                  href="/fleet"
                  className="flex items-center gap-1 text-[0.8rem] font-medium text-brand-600 hover:underline dark:text-brand-300"
                >
                  All vehicles <ArrowUpRight className="size-3.5" />
                </Link>
              }
            />
            <ul className="divide-y">
              {(vehicles ?? []).map((v) => (
                <li
                  key={v.id}
                  className="flex items-center gap-3 px-5 py-2.5 transition-colors hover:bg-[var(--surface-sunk)]"
                >
                  <Truck className="size-4 shrink-0 text-[var(--text-faint)]" />
                  <span className="font-mono text-[0.8rem] font-medium">{v.code}</span>
                  <span className="flex-1 truncate text-[0.82rem] text-[var(--text-soft)]">
                    {v.plate}
                  </span>
                  <span className="tnum text-[0.75rem] text-[var(--text-faint)]">
                    {num(v.odometer)} km
                  </span>
                  <Badge tone={STATUS_TONE[v.status] ?? "neutral"} dot={v.status === "on_trip"}>
                    {v.status.replace("_", " ")}
                  </Badge>
                </li>
              ))}
            </ul>
          </Card>
        </Reveal>
        )}

        <Reveal delay={0.4}>
          <Card className="h-full">
            <CardHeader
              title="On the road now"
              subtitle={driver ? "Your live trips" : mechanic ? "Which trucks are out" : "Trips the office no longer has to phone about"}
              action={
                <Link
                  href="/trips"
                  className="flex items-center gap-1 text-[0.8rem] font-medium text-brand-600 hover:underline dark:text-brand-300"
                >
                  All trips <ArrowUpRight className="size-3.5" />
                </Link>
              }
            />
            {live?.length ? (
              <Table>
                <thead>
                  <tr>
                    <Th>Trip</Th>
                    <Th>Route</Th>
                    <Th>State</Th>
                    {showRate ? <Th align="right">Rate</Th> : null}
                  </tr>
                </thead>
                <tbody>
                  {live.map((t) => (
                    <Tr key={t.id}>
                      <Td>
                        <Link
                          href={`/trips/${t.id}`}
                          className="font-mono text-[0.8rem] font-medium text-brand-600 hover:underline dark:text-brand-300"
                        >
                          {t.trip_no}
                        </Link>
                        <span className="block text-[0.72rem] text-[var(--text-faint)]">
                          {shortDate(t.planned_for)}
                        </span>
                      </Td>
                      <Td>
                        <span className="text-[0.84rem]">
                          {t.origin} <span className="text-[var(--text-faint)]">→</span>{" "}
                          {t.destination}
                        </span>
                      </Td>
                      <Td>
                        <TripStateBadge state={t.state ?? "assigned"} />
                      </Td>
                      {showRate ? <Td align="right">{money(t.agreed_rate)}</Td> : null}
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <Empty
                title="Nothing on the road"
                hint="Every assigned trip has been delivered."
              />
            )}
          </Card>
        </Reveal>
      </div>

      {/* Activity + pipeline */}
      {officeDash ? (
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Reveal delay={0.42}>
          <Card className="h-full">
            <CardHeader
              title="Recent activity"
              subtitle="Every change, with who made it — the same record the audit trail keeps"
              action={
                <Link href="/audit" className="flex items-center gap-1 text-[0.8rem] font-medium text-brand-600 hover:underline dark:text-brand-300">
                  Audit trail <ArrowUpRight className="size-3.5" />
                </Link>
              }
            />
            {activity?.length ? (
              <ul className="divide-y">
                {activity.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 px-5 py-2.5">
                    <History className="size-3.5 shrink-0 text-[var(--text-faint)]" />
                    <span className="min-w-0 flex-1 text-[0.85rem]">
                      <span className="font-medium">{a.actor_name ?? "System"}</span>{" "}
                      <span className="text-[var(--text-soft)]">
                        {ACTION_LABEL[a.action] ?? a.action} a{" "}
                        {String(a.table_name).replace(/_/g, " ").replace(/s$/, "")}
                      </span>
                    </span>
                    <span className="shrink-0 text-[0.74rem] text-[var(--text-faint)]">
                      {relative(a.at)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="Nothing has changed yet" />
            )}
          </Card>
        </Reveal>

        <Reveal delay={0.46}>
          <Card className="h-full">
            <CardHeader
              title="Out for response"
              subtitle="Quotations a customer has not yet decided on"
              action={
                <Link href="/quotations" className="flex items-center gap-1 text-[0.8rem] font-medium text-brand-600 hover:underline dark:text-brand-300">
                  Pipeline <ArrowUpRight className="size-3.5" />
                </Link>
              }
            />
            {pipeline?.length ? (
              <ul className="divide-y">
                {pipeline.map((q) => (
                  <li key={q.id} className="flex items-center gap-3 px-5 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.85rem] font-medium">
                        {q.customer_name}
                      </span>
                      <span className="block font-mono text-[0.72rem] text-[var(--text-faint)]">
                        {q.quote_no}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block text-[0.86rem] font-medium tnum">{money(q.total)}</span>
                      {q.is_expiring ? (
                        <Badge tone="warn">{Number(q.days_left) < 0 ? "lapsed" : `${q.days_left}d left`}</Badge>
                      ) : (
                        <span className="block text-[0.72rem] text-[var(--text-faint)]">
                          {q.days_left}d left
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="Nothing out for response" hint="Raise a quotation to start the pipeline." />
            )}
          </Card>
        </Reveal>
      </div>
      ) : null}

      {/* Anomalies + expiries */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Reveal delay={0.5}>
          <Card>
            <CardHeader
              title="Fuel outside baseline"
              subtitle={driver ? "Your fills, measured against that truck's own history" : "Each truck measured against its own history, not a fleet average"}
            />
            {anomalies?.length ? (
              <ul className="divide-y">
                {anomalies.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                    <Fuel className="size-4 shrink-0 text-crit-500" />
                    <span className="flex-1">
                      <span className="block text-[0.85rem] font-medium">
                        {vehicleMap.get(a.vehicle_id!)?.code ?? "—"} ·{" "}
                        {num(a.litres, 1)} L
                      </span>
                      <span className="block text-[0.75rem] text-[var(--text-soft)]">
                        {a.anomaly_note}
                      </span>
                    </span>
                    <span className="text-right">
                      <Badge tone="crit">
                        {Number(a.variance_pct) > 0 ? "+" : ""}
                        {num(a.variance_pct, 0)}%
                      </Badge>
                      <span className="mt-0.5 block text-[0.7rem] text-[var(--text-faint)]">
                        {relative(a.filled_at)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="Every fill within tolerance" />
            )}
          </Card>
        </Reveal>

        <Reveal delay={0.54}>
          <Card>
            <CardHeader
              title="Expiring paperwork"
              subtitle={driver ? "Your documents" : mechanic ? "Vehicle papers that keep a truck legal" : "One list across drivers, vehicles and the company"}
              action={
                <Link
                  href="/compliance"
                  className="flex items-center gap-1 text-[0.8rem] font-medium text-brand-600 hover:underline dark:text-brand-300"
                >
                  All documents <ArrowUpRight className="size-3.5" />
                </Link>
              }
            />
            {papers.length ? (
              <ul className="divide-y">
                {papers.slice(0, 5).map((d) => (
                  <li key={d.id} className="flex items-center gap-3 px-5 py-3">
                    <ShieldAlert
                      className={
                        d.state === "expired"
                          ? "size-4 shrink-0 text-crit-500"
                          : "size-4 shrink-0 text-warn-500"
                      }
                    />
                    <span className="flex-1">
                      <span className="block text-[0.85rem] font-medium">{d.doc_type}</span>
                      <span className="block text-[0.75rem] text-[var(--text-soft)]">
                        {d.subject}
                      </span>
                    </span>
                    <span className="text-right">
                      <Badge tone={d.state === "expired" ? "crit" : "warn"}>
                        {Number(d.days_left) < 0
                          ? `${Math.abs(Number(d.days_left))}d overdue`
                          : `${d.days_left}d left`}
                      </Badge>
                      <span className="mt-0.5 block text-[0.7rem] text-[var(--text-faint)]">
                        {shortDate(d.expires_on)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="Nothing expiring in the next 60 days" />
            )}
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
