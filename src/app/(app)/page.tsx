import Link from "next/link";
import {
  TrendingUp, Wallet, Route as RouteIcon, AlertTriangle, Clock,
  Truck, ReceiptText, ShieldAlert, Fuel, ArrowUpRight,
  Plus, FileSignature, History, Sparkles, Coins,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Badge, Table, Th, Td, Tr, Empty } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { TripStateBadge, LIVE_STATES } from "@/components/ui/trip-state";
import { MarginChart, type Point } from "@/components/charts/margin-chart";
import { money, num, shortDate, relative, pct, isoDate, monthStart, daysAgo } from "@/lib/format";
import { Button } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const supabase = await createClient();

  const now = new Date();
  const from = monthStart(now);
  const to = isoDate(now);
  const ninetyAgo = daysAgo(90, now);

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
  ] = await Promise.all([
    supabase.rpc("dashboard_summary", { p_from: from, p_to: to }),
    supabase
      .from("trips")
      .select("id, trip_no, state, origin, destination, planned_for, agreed_rate")
      .in("state", [...LIVE_STATES])
      .is("deleted_at", null)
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
      .gte("planned_for", ninetyAgo)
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
      .select("id, doc_type, subject, expires_on, days_left, state")
      .in("state", ["expiring", "expired"])
      .order("expires_on")
      .limit(5),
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
      .gte("spent_on", from),
  ]);

  const s = (summary ?? {}) as Record<string, number>;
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
            Operations ·{" "}
            {now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1 className="font-display text-[2.1rem] font-bold leading-none tracking-[-0.015em]">
            Command centre
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/assistant">
            <Button variant="secondary">
              <Sparkles className="size-3.5" /> Ask
            </Button>
          </Link>
          <Link href="/quotations">
            <Button variant="secondary">
              <FileSignature className="size-3.5" /> Quote
            </Button>
          </Link>
          <Link href="/fuel">
            <Button variant="secondary">
              <Fuel className="size-3.5" /> Log fuel
            </Button>
          </Link>
          <Link href="/trips">
            <Button variant="primary">
              <Plus className="size-3.5" /> New trip
            </Button>
          </Link>
        </div>
      </div>

      {/* Headline figures */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile
          label="Revenue · MTD"
          value={s.revenue ?? 0}
          format="money"
          icon={<TrendingUp className="size-4" />}
          hint={`${num(s.trip_count)} trips this month`}
          delay={0}
        />
        <StatTile
          label="Gross margin · MTD"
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
          label="Costs · MTD" value={costsThisMonth} format="money"
          icon={<Coins className="size-4" />} hint="Approved spend this month" delay={0.22}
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
          icon={<Fuel className="size-4" />} hint="Fills this month" delay={0.28}
        />
      </div>

      {/* Chart + action queue */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <Reveal delay={0.25}>
          <Card className="h-full">
            <CardHeader
              title="Revenue and margin"
              subtitle="Weekly, last 90 days"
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
              ].map((row) => (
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

      {/* Fleet board + live trips */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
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

        <Reveal delay={0.4}>
          <Card className="h-full">
            <CardHeader
              title="On the road now"
              subtitle="Trips the office no longer has to phone about"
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
                    <Th align="right">Rate</Th>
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
                        <TripStateBadge state={t.state} />
                      </Td>
                      <Td align="right">{money(t.agreed_rate)}</Td>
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

      {/* Anomalies + expiries */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Reveal delay={0.5}>
          <Card>
            <CardHeader
              title="Fuel outside baseline"
              subtitle="Each truck measured against its own history, not a fleet average"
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
              subtitle="One list across drivers, vehicles and the company"
              action={
                <Link
                  href="/compliance"
                  className="flex items-center gap-1 text-[0.8rem] font-medium text-brand-600 hover:underline dark:text-brand-300"
                >
                  All documents <ArrowUpRight className="size-3.5" />
                </Link>
              }
            />
            {expiring?.length ? (
              <ul className="divide-y">
                {expiring.map((d) => (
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
