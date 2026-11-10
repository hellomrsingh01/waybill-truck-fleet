import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft, MapPin, Package, Clock, FileCheck2, Truck, User,
  Receipt, Fuel as FuelIcon, AlertTriangle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Badge, Empty } from "@/components/ui/primitives";
import { Attachments } from "./attachments";
import { Reveal } from "@/components/ui/stat";
import { TripStateBadge, STATE_LABEL, TRIP_STATES, driverMayAdvance } from "@/components/ui/trip-state";
import { ActionFormButton } from "@/components/ui/crud";
import { expenseFields, fuelFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { today, nowLocal } from "@/lib/options";
import { money, money2, num, dateTime, shortDate, hours } from "@/lib/format";
import { AdvanceButton, CancelTripButton, InvoiceButton } from "../state-control";
import { ApproveTripButton, ReviewChangeButton } from "../approval";
import { canInvoice, canWriteOps, hidesMoney, isOffice } from "@/lib/roles";
import { reviewLines } from "@/lib/trip-review";

export const dynamic = "force-dynamic";

export default async function TripDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [
    { data: trip }, { data: margin }, { data: events }, { data: expenses }, { data: fuel },
    { data: categories }, { data: vendors }, { data: drivers }, { data: vehicles },
    { data: customers },
    { data: attachments },
    { data: me },
    { data: change },
  ] = await Promise.all([
      supabase.from("trips").select("*").eq("id", id).maybeSingle(),
      supabase.from("trip_margin").select("*").eq("id", id).maybeSingle(),
      supabase.from("trip_events").select("*").eq("trip_id", id).order("at"),
      supabase
        .from("expenses")
        .select("id, description, amount, base_amount, status, spent_on, receipt_path, method")
        .eq("trip_id", id)
        .is("deleted_at", null)
        .order("spent_on"),
      supabase
        .from("fuel_logs")
        .select("id, litres, amount, l_per_100km, variance_pct, is_anomaly, station, filled_at")
        .eq("trip_id", id)
        .is("deleted_at", null),
      supabase.from("expense_categories").select("id, code, label").order("sort_order"),
      supabase.from("vendors").select("id, code, name").is("deleted_at", null).order("name"),
      supabase.from("drivers").select("id, code, full_name").is("deleted_at", null).order("code"),
      supabase.from("vehicles").select("id, code, plate, kind").is("deleted_at", null).order("code"),
      supabase.from("customers").select("id, name").is("deleted_at", null),
      supabase
        .from("trip_attachments")
        .select("id, path, file_name, mime_type, size_bytes, kind, created_at, profiles(full_name)")
        .eq("trip_id", id)
        .is("deleted_at", null)
        .order("created_at"),
      user
        ? supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from("trip_change_requests")
        .select("id, proposed")
        .eq("trip_id", id)
        .eq("status", "pending")
        .maybeSingle(),
    ]);

  if (!trip || !margin) notFound();

  const office = isOffice(me?.role);
  const driverRole = me?.role === "driver";
  const showMoney = !hidesMoney(me?.role);
  const invoicing = canInvoice(me?.role);
  const canWrite = canWriteOps(me?.role);
  const proposed = change?.proposed && typeof change.proposed === "object" && !Array.isArray(change.proposed)
    ? change.proposed as Record<string, unknown>
    : null;
  const lines = reviewLines(trip, proposed, {
    customer: (id) => customers?.find((c) => c.id === id)?.name,
    vehicle: (id) => {
      const found = vehicles?.find((v) => v.id === id);
      return found ? `${found.code} · ${found.plate}` : undefined;
    },
  });

  const tripOpt = [{ value: trip.id, label: `${trip.trip_no} · ${trip.origin} → ${trip.destination}` }];
  const driverOpts = toOptions(drivers, (d) => `${d.code} · ${d.full_name}`);
  const vehicleOpts = toOptions((vehicles ?? []).filter((v) => v.kind === "truck"), (v) => `${v.code} · ${v.plate}`);
  const expFields = expenseFields(
    toOptions(categories, (c) => c.label), tripOpt, vehicleOpts, driverOpts,
    toOptions(vendors, (v) => `${v.code} · ${v.name}`),
  );
  const fFields = fuelFields(vehicleOpts, driverOpts, tripOpt);
  const tripDefaults = {
    trip_id: trip.id, vehicle_id: trip.vehicle_id ?? "", driver_id: trip.driver_id ?? "",
  };

  const reached = new Map(events?.map((e) => [e.to_state, e]) ?? []);
  const currentIdx = (TRIP_STATES as readonly string[]).indexOf(trip.state);

  const costs = [
    { label: "Fuel", value: Number(margin.fuel_cost ?? 0) },
    { label: "Tolls, per-diem and other expenses", value: Number(margin.expenses ?? 0) },
    { label: "Driver pay attributable to this trip", value: Number(margin.driver_cost ?? 0) },
    { label: "Vehicle depreciation and insurance", value: Number(margin.fixed_cost ?? 0) },
    ...(Number(margin.carrier_cost) > 0
      ? [{ label: "Subcontracted carrier", value: Number(margin.carrier_cost) }]
      : []),
  ];
  const totalCost = costs.reduce((a, c) => a + c.value, 0);
  const revenue = Number(margin.revenue ?? 0);
  const m = Number(margin.margin ?? 0);
  const marginPct = revenue ? (m / revenue) * 100 : 0;

  return (
    <div className="mx-auto max-w-[1200px]">
      <Link
        href="/trips"
        className="mb-4 inline-flex items-center gap-1.5 text-[0.82rem] text-[var(--text-soft)] transition-colors hover:text-[var(--text)]"
      >
        <ArrowLeft className="size-3.5" /> All trips
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow mb-1.5">{shortDate(trip.planned_for)}</p>
          <h1 className="font-display text-[2rem] font-bold leading-none tracking-tight">
            {trip.trip_no}
          </h1>
          <p className="mt-2 flex items-center gap-2 text-[1rem] text-[var(--text-soft)]">
            <MapPin className="size-4" />
            {trip.origin} <span className="text-[var(--text-faint)]">→</span> {trip.destination}
            <span className="text-[var(--text-faint)]">·</span>
            {margin.customer_name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TripStateBadge state={trip.state} />
          {trip.awaiting_approval ? <Badge tone="warn">Awaiting approval</Badge> : null}
          {showMoney && margin.under_rate ? (
            <Badge tone="warn">
              <AlertTriangle className="size-3" /> Below rate card
            </Badge>
          ) : null}
          {office && !trip.awaiting_approval ? (
            <CancelTripButton tripId={trip.id} state={trip.state} />
          ) : null}
          {trip.awaiting_approval && office ? (
            <ApproveTripButton tripId={trip.id} tripNo={trip.trip_no} />
          ) : change && office ? (
            <ReviewChangeButton requestId={change.id} tripNo={trip.trip_no} lines={lines} />
          ) : trip.awaiting_approval || !(office || (driverRole && driverMayAdvance(trip.state))) ? (
            invoicing && !trip.awaiting_approval ? (
              <InvoiceButton tripId={trip.id} state={trip.state} size="md" />
            ) : null
          ) : (
            <AdvanceButton tripId={trip.id} state={trip.state} size="md" />
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        {/* Lifecycle */}
        <Reveal>
          <Card className="h-full">
            <CardHeader
              title="Lifecycle"
              subtitle="Each step stamped with a time and whoever moved it"
            />
            <ol className="relative px-5 py-4">
              <span
                aria-hidden
                className="absolute bottom-6 left-[1.85rem] top-7 w-px bg-[var(--line)]"
              />
              {TRIP_STATES.map((st, i) => {
                const ev = reached.get(st);
                const done = i <= currentIdx;
                return (
                  <li key={st} className="relative flex gap-3 pb-3 last:pb-0">
                    <span
                      className={
                        done
                          ? "relative z-10 mt-1 grid size-[0.9rem] shrink-0 place-items-center rounded-full bg-brand-500 ring-4 ring-[var(--surface)]"
                          : "relative z-10 mt-1 size-[0.9rem] shrink-0 rounded-full border-2 border-[var(--line-strong)] bg-[var(--surface)] ring-4 ring-[var(--surface)]"
                      }
                    >
                      {i === currentIdx ? (
                        <span className="absolute inset-0 animate-[pulse-ring_2.4s_cubic-bezier(0.4,0,0.6,1)_infinite] rounded-full bg-brand-400/50" />
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1 pb-1">
                      <span
                        className={
                          done
                            ? "block text-[0.88rem] font-medium"
                            : "block text-[0.88rem] text-[var(--text-faint)]"
                        }
                      >
                        {STATE_LABEL[st]}
                      </span>
                      {ev ? (
                        <span className="block text-[0.74rem] text-[var(--text-soft)]">
                          {dateTime(ev.at)} · {ev.actor_name ?? "—"}
                        </span>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ol>
            {Number(trip.detention_hours) > 0 ? (
              <div className="mx-5 mb-5 flex items-start gap-2.5 rounded-md border border-warn-300/60 bg-warn-50 px-3 py-2.5 dark:bg-warn-500/10">
                <Clock className="mt-0.5 size-4 shrink-0 text-warn-600 dark:text-warn-300" />
                <p className="text-[0.82rem] text-[var(--text-soft)]">
                  <span className="font-medium text-[var(--text)]">
                    {hours(trip.detention_hours)} waiting beyond the free window
                  </span>
                  {showMoney ? (
                    <>
                      {" "}— billed at {money(margin.detention_charge)}. Computed from the arrival and
                      departure stamps above, not from anyone&apos;s recollection.
                    </>
                  ) : "."}
                </p>
              </div>
            ) : null}
          </Card>
        </Reveal>

        <div className="flex flex-col gap-4">
          {showMoney ? (
          <Reveal delay={0.06}>
            <Card>
              <CardHeader title="Margin" subtitle="Revenue less everything this trip consumed" />
              <div className="px-5 py-4">
                <div className="flex items-baseline justify-between border-b pb-3">
                  <span className="text-[0.88rem]">Agreed rate</span>
                  <span className="tnum font-medium">{money2(margin.agreed_rate)}</span>
                </div>
                {Number(margin.detention_charge) > 0 ? (
                  <div className="flex items-baseline justify-between border-b py-2">
                    <span className="text-[0.88rem]">Detention</span>
                    <span className="tnum font-medium text-good-500 dark:text-good-300">
                      +{money2(margin.detention_charge)}
                    </span>
                  </div>
                ) : null}
                {costs.map((c) => (
                  <div key={c.label} className="flex items-baseline justify-between border-b py-2">
                    <span className="text-[0.85rem] text-[var(--text-soft)]">{c.label}</span>
                    <span className="tnum text-[var(--text-soft)]">−{money2(c.value)}</span>
                  </div>
                ))}
                <div className="mt-3 flex items-baseline justify-between">
                  <span className="font-display text-[1.05rem] font-semibold">Margin</span>
                  <span className="text-right">
                    <span
                      className={
                        m >= 0
                          ? "block font-display text-[1.6rem] font-bold leading-none tnum text-good-500 dark:text-good-300"
                          : "block font-display text-[1.6rem] font-bold leading-none tnum text-crit-500 dark:text-crit-300"
                      }
                    >
                      {money2(m)}
                    </span>
                    <span className="mt-0.5 block text-[0.75rem] text-[var(--text-faint)]">
                      {marginPct.toFixed(1)}% of {money(revenue)} · cost {money(totalCost)}
                    </span>
                  </span>
                </div>
              </div>
            </Card>
          </Reveal>
          ) : null}

          {/* Assignment */}
          <Reveal delay={0.12}>
            <Card>
              <CardHeader title="Assignment" />
              <dl className="grid grid-cols-2 gap-px bg-[var(--line)]">
                {[
                  { icon: Truck, label: "Vehicle", value: `${margin.vehicle_code ?? "—"} · ${margin.vehicle_plate ?? ""}` },
                  { icon: User, label: "Driver", value: margin.driver_name ?? "—" },
                  { icon: Package, label: "Cargo", value: `${trip.cargo_type ?? "—"} · ${num(trip.weight_tons, 1)} t` },
                  { icon: MapPin, label: "Distance", value: `${num(margin.actual_km)} km` },
                ].map((f) => (
                  <div key={f.label} className="bg-[var(--surface)] px-5 py-3">
                    <dt className="eyebrow mb-1 flex items-center gap-1.5">
                      <f.icon className="size-3" /> {f.label}
                    </dt>
                    <dd className="text-[0.88rem] font-medium">{f.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex items-center gap-2 border-t px-5 py-3">
                <FileCheck2
                  className={
                    trip.pod_path
                      ? "size-4 text-good-500"
                      : "size-4 text-[var(--text-faint)]"
                  }
                />
                <span className="text-[0.85rem]">
                  {trip.pod_path ? (
                    <>
                      Proof of delivery on file
                      <span className="ml-1.5 font-mono text-[0.74rem] text-[var(--text-faint)]">
                        {trip.pod_path}
                      </span>
                    </>
                  ) : (
                    <span className="text-[var(--text-soft)]">
                      No proof of delivery — this trip cannot be invoiced
                    </span>
                  )}
                </span>
              </div>
            </Card>
          </Reveal>
        </div>
      </div>

      {/* Costs detail */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Reveal delay={0.18}>
          <Card>
            <CardHeader title="Expenses" subtitle="Everything charged against this trip"
              action={<ActionFormButton table="expenses" label="Add" title="Add an expense"
                fields={expFields}
                defaults={{ ...tripDefaults, spent_on: today(), method: "cash_float" }} />} />
            {expenses?.length ? (
              <ul className="divide-y">
                {expenses.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 px-5 py-2.5">
                    <Receipt className="size-4 shrink-0 text-[var(--text-faint)]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.85rem]">{e.description}</span>
                      <span className="block text-[0.72rem] text-[var(--text-faint)]">
                        {shortDate(e.spent_on)} · {e.method.replace("_", " ")}
                        {!e.receipt_path ? " · no receipt" : ""}
                      </span>
                    </span>
                    <Badge tone={e.status === "approved" ? "good" : e.status === "submitted" ? "warn" : "neutral"}>
                      {e.status}
                    </Badge>
                    <span className="tnum w-20 text-right text-[0.85rem] font-medium">
                      {money2(e.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="No expenses recorded" />
            )}
          </Card>
        </Reveal>

        <Reveal delay={0.24}>
          <Card>
            <CardHeader title="Fuel" subtitle="Measured against this truck's own baseline"
              action={canWrite ? <ActionFormButton table="fuel_logs" label="Log fill" title="Log a fuel fill"
                description="The odometer reading is what makes consumption measurable — without it this fill cannot be scored."
                fields={fFields}
                defaults={{ ...tripDefaults, filled_at: nowLocal(), unit_price: 2.88 }} /> : undefined} />
            {fuel?.length ? (
              <ul className="divide-y">
                {fuel.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 px-5 py-2.5">
                    <FuelIcon
                      className={
                        f.is_anomaly
                          ? "size-4 shrink-0 text-crit-500"
                          : "size-4 shrink-0 text-[var(--text-faint)]"
                      }
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.85rem]">
                        {num(f.litres, 1)} L · {f.station}
                      </span>
                      <span className="block text-[0.72rem] text-[var(--text-faint)]">
                        {f.l_per_100km ? `${num(f.l_per_100km, 1)} L/100km` : "—"} ·{" "}
                        {shortDate(f.filled_at)}
                      </span>
                    </span>
                    {f.is_anomaly ? (
                      <Badge tone="crit">
                        {Number(f.variance_pct) > 0 ? "+" : ""}
                        {num(f.variance_pct, 0)}%
                      </Badge>
                    ) : null}
                    <span className="tnum w-20 text-right text-[0.85rem] font-medium">
                      {money2(f.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="No fuel recorded against this trip" />
            )}
          </Card>
        </Reveal>

        <Reveal delay={0.3}>
          <Attachments
            rows={(attachments ?? []).map((a) => ({
              id: a.id,
              path: a.path,
              file_name: a.file_name,
              mime_type: a.mime_type,
              size_bytes: a.size_bytes,
              kind: a.kind,
              created_at: a.created_at,
              uploader:
                (a.profiles as unknown as { full_name?: string } | null)?.full_name ?? null,
            }))}
          />
        </Reveal>
      </div>
    </div>
  );
}
