import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Table, Th, Td, Tr, Empty, Badge, PageHeader } from "@/components/ui/primitives";
import { TripStateBadge, STATE_LABEL, driverMayAdvance } from "@/components/ui/trip-state";
import { Reveal } from "@/components/ui/stat";
import { RowMenu } from "@/components/ui/crud";
import { SearchBox, SelectFilter } from "@/components/ui/toolbar";
import { tripFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { today } from "@/lib/options";
import { money, shortDate, num, hours } from "@/lib/format";
import { canCreateTrip, canInvoice, hidesMoney, isOffice } from "@/lib/roles";
import { overlayProposal, reviewLines } from "@/lib/trip-review";
import { TripFilter } from "./filter";
import { TripDates } from "./dates";
import { PinButton } from "./pin";
import { AdvanceButton, InvoiceButton } from "./state-control";
import { NewTripButton } from "./new-trip";
import { ApproveTripButton, ReviewChangeButton, TripNotices } from "./approval";

export const dynamic = "force-dynamic";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const STATUSES = [
  "created", "assigned", "accepted", "at_loading", "loaded", "in_transit",
  "at_unloading", "delivered", "pod_uploaded", "verified", "invoiced", "paid", "cancelled",
] as const;

function like(value: string) {
  return value.replace(/[%_,.()]/g, "").trim();
}

export default async function TripsPage({
  searchParams,
}: {
  searchParams: Promise<{
    state?: string;
    from?: string;
    to?: string;
    customer?: string;
    driver?: string;
    vehicle?: string;
    status?: string;
    q?: string;
    loc?: string;
  }>;
}) {
  const { state, from, to, customer, driver, vehicle, status, q: query, loc } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  let list = supabase
    .from("trip_margin")
    .select("*")
    .order("planned_for", { ascending: false })
    .limit(200);

  if (state === "live") {
    list = list.in("state", [
      "assigned", "accepted", "at_loading", "loaded", "in_transit", "at_unloading",
    ]);
  } else if (state === "unbilled") {
    list = list.in("state", ["delivered", "pod_uploaded", "verified"]);
  } else if (state === "under_rate") {
    list = list.eq("under_rate", true);
  }

  if (from && ISO_DATE.test(from)) list = list.gte("planned_for", from);
  if (to && ISO_DATE.test(to)) list = list.lte("planned_for", to);
  if (customer) list = list.eq("customer_id", customer);
  if (driver) list = list.eq("driver_id", driver);
  if (vehicle) list = list.eq("vehicle_id", vehicle);
  if (status && (STATUSES as readonly string[]).includes(status)) {
    list = list.eq("state", status as (typeof STATUSES)[number]);
  }

  const needle = query ? like(query) : "";
  const place = loc ? like(loc) : "";
  if (needle && place) {
    list = list.or(
      `and(or(trip_no.ilike.%${needle}%,origin.ilike.%${needle}%,destination.ilike.%${needle}%,customer_name.ilike.%${needle}%),or(origin.ilike.%${place}%,destination.ilike.%${place}%))`,
    );
  } else if (needle) {
    list = list.or(
      `trip_no.ilike.%${needle}%,origin.ilike.%${needle}%,destination.ilike.%${needle}%,customer_name.ilike.%${needle}%`,
    );
  } else if (place) {
    list = list.or(`origin.ilike.%${place}%,destination.ilike.%${place}%`);
  }

  const [
    { data: trips },
    { data: customers },
    { data: vehicles },
    { data: drivers },
    { data: profile },
    { data: pins },
    { data: waiting },
    { data: changes },
    { data: notices },
  ] = await Promise.all([
    list,
    supabase.from("customers").select("id, code, name").is("deleted_at", null).eq("is_active", true).order("name"),
    supabase.from("vehicles").select("id, code, plate, kind").is("deleted_at", null).order("code"),
    supabase.from("drivers").select("id, code, full_name, default_vehicle_id").is("deleted_at", null).eq("status", "active").order("code"),
    user
      ? supabase.from("profiles").select("tenant_id, role").eq("id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("trip_pins").select("trip_id, created_at").order("created_at", { ascending: false }),
    supabase.from("trips").select("id").eq("awaiting_approval", true).is("deleted_at", null),
    supabase.from("trip_change_requests").select("id, trip_id, proposed").eq("status", "pending"),
    user
      ? supabase.from("notifications").select("id, title, body").is("read_at", null).order("created_at", { ascending: false }).limit(8)
      : Promise.resolve({ data: [] }),
  ]);

  const { data: suggestedNo } = profile
    ? await supabase.rpc("next_trip_no", { p_tenant: profile.tenant_id })
    : { data: null };

  const role = profile?.role ?? null;
  const office = isOffice(role);
  const driverRole = role === "driver";
  const showMoney = !hidesMoney(role);
  const invoicing = canInvoice(role);

  const awaiting = new Set((waiting ?? []).map((row) => row.id));
  const changeByTrip = new Map((changes ?? []).map((row) => [row.trip_id, row]));
  const pendingIds = [...new Set([...awaiting, ...changeByTrip.keys()])];
  const narrowed = Boolean(state || from || to || customer || driver || vehicle || status || query || loc);

  let merged = trips ?? [];
  if (!narrowed && pendingIds.length) {
    const missing = pendingIds.filter((id) => !merged.some((row) => row.id === id));
    if (missing.length) {
      const { data: extra } = await supabase.from("trip_margin").select("*").in("id", missing);
      merged = [...(extra ?? []), ...merged];
    }
  }

  const pinOrder = new Map((pins ?? []).map((p, i) => [p.trip_id, i]));
  const rows = [...merged].sort((a, b) => {
    const ap = awaiting.has(a.id!) || changeByTrip.has(a.id!);
    const bp = awaiting.has(b.id!) || changeByTrip.has(b.id!);
    if (ap !== bp) return ap ? -1 : 1;
    const aPin = pinOrder.has(a.id!);
    const bPin = pinOrder.has(b.id!);
    if (aPin !== bPin) return aPin ? -1 : 1;
    if (aPin && bPin) return pinOrder.get(a.id!)! - pinOrder.get(b.id!)!;
    return 0;
  });

  const fields = tripFields(
    toOptions(customers, (c) => `${c.code} · ${c.name}`),
    toOptions((vehicles ?? []).filter((v) => v.kind === "truck"), (v) => `${v.code} · ${v.plate}`),
    toOptions((vehicles ?? []).filter((v) => v.kind === "trailer"), (v) => `${v.code} · ${v.plate}`),
    toOptions(drivers, (d) => `${d.code} · ${d.full_name}`),
  );
  const hiddenFromDriver = new Set([
    "agreed_rate", "card_rate", "other_charges", "subcontracted", "carrier_cost",
  ]);
  // A driver sees only their own driver row (RLS), so it is the first and only
  // one. The Driver field is shown locked to them — the database sets it from
  // the sign-in regardless — and their usual truck is suggested.
  const self = driverRole ? drivers?.[0] : undefined;
  const driverCreateFields = fields
    .filter((f) => !hiddenFromDriver.has(f.name))
    .map((f) => (f.name === "driver_id" ? { ...f, readOnly: true, hint: "You — set from your sign-in" } : f));
  const createDefaults = {
    trip_no: suggestedNo ?? "",
    planned_for: today(),
    subcontracted: false,
    ...(self ? { driver_id: self.id, vehicle_id: self.default_vehicle_id ?? "" } : {}),
  };
  const driverEditFields = driverCreateFields.filter((f) => f.name !== "attachments" && f.name !== "trip_no");

  const rowIds = rows.map((row) => row.id).filter((id): id is string => Boolean(id));
  const [{ data: detailRows }, { data: commercialRows }] = rowIds.length
    ? await Promise.all([
        supabase
          .from("trips")
          .select("id, cargo_type, weight_tons, trailer_id, seal_no, notes, origin, destination, planned_for, customer_id, vehicle_id, distance_km")
          .in("id", rowIds),
        showMoney
          ? supabase.from("trip_commercials").select("trip_id, subcontracted, carrier_cost").in("trip_id", rowIds)
          : Promise.resolve({ data: [] as { trip_id: string; subcontracted: boolean; carrier_cost: number }[] }),
      ])
    : [{ data: [] }, { data: [] }];
  const changeDetail = new Map((detailRows ?? []).map((row) => [row.id, row]));
  const commercialByTrip = new Map((commercialRows ?? []).map((row) => [row.trip_id, row]));

  const names = {
    customer: (id: string) => customers?.find((c) => c.id === id)?.name,
    vehicle: (id: string) => {
      const found = vehicles?.find((v) => v.id === id);
      return found ? `${found.code} · ${found.plate}` : undefined;
    },
  };

  const totals = rows.reduce(
    (a, t) => ({
      revenue: a.revenue + Number(t.revenue ?? 0),
      margin: a.margin + Number(t.margin ?? 0),
      detention: a.detention + Number(t.detention_charge ?? 0),
    }),
    { revenue: 0, margin: 0, detention: 0 },
  );

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Operations"
        title="Trips"
        subtitle={
          driverRole
            ? "Your jobs, from assigned through to proof of delivery."
            : "Every job from creation to payment. Margin is computed from the trip's own timestamps and costs, not entered by hand."
        }
        action={
          canCreateTrip(role) ? (
            <NewTripButton
              fields={driverRole ? driverCreateFields : fields}
              defaults={createDefaults}
              description={
                driverRole
                  ? "The office sets the rate before this trip can start. The rate is not shown to you."
                  : undefined
              }
            />
          ) : undefined
        }
      />

      <TripNotices items={notices ?? []} />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <TripFilter active={state ?? "all"} showRate={showMoney} />
        {showMoney ? (
        <div className="flex gap-5 text-[0.82rem]">
          <span>
            <span className="eyebrow mr-1.5">Revenue</span>
            <span className="tnum font-semibold">{money(totals.revenue)}</span>
          </span>
          <span>
            <span className="eyebrow mr-1.5">Margin</span>
            <span className="tnum font-semibold text-good-500 dark:text-good-300">
              {money(totals.margin)}
            </span>
          </span>
          <span>
            <span className="eyebrow mr-1.5">Detention</span>
            <span className="tnum font-semibold">{money(totals.detention)}</span>
          </span>
        </div>
        ) : null}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchBox placeholder="Trip, route, customer…" />
        <SearchBox param="loc" placeholder="Load or delivery" />
        <SelectFilter
          param="customer"
          allLabel="All customers"
          width="11.5rem"
          options={(customers ?? []).map((c) => ({ value: c.id, label: c.name }))}
        />
        {driverRole ? null : (
        <SelectFilter
          param="driver"
          allLabel="All drivers"
          width="10rem"
          options={(drivers ?? []).map((d) => ({ value: d.id, label: d.full_name }))}
        />
        )}
        <SelectFilter
          param="vehicle"
          allLabel="All vehicles"
          width="9.5rem"
          options={(vehicles ?? []).filter((v) => v.kind === "truck").map((v) => ({
            value: v.id,
            label: `${v.code} · ${v.plate}`,
          }))}
        />
        <SelectFilter
          param="status"
          allLabel="All statuses"
          width="9.5rem"
          options={STATUSES.map((s) => ({ value: s, label: STATE_LABEL[s] }))}
        />
        <TripDates from={from && ISO_DATE.test(from) ? from : ""} to={to && ISO_DATE.test(to) ? to : ""} />
      </div>

      <Reveal>
        <Card className="overflow-hidden">
          {rows.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Trip</Th>
                  <Th>Route</Th>
                  <Th>Customer</Th>
                  <Th>Truck · Driver</Th>
                  <Th>State</Th>
                  <Th align="right">Distance</Th>
                  <Th align="right">Waiting</Th>
                  {showMoney ? <Th align="right">Revenue</Th> : null}
                  {showMoney ? <Th align="right">Margin</Th> : null}
                  <Th align="right">Next step</Th>
                  <Th align="right"></Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => {
                  const m = Number(t.margin ?? 0);
                  const waitingRate = awaiting.has(t.id!);
                  const change = changeByTrip.get(t.id!);
                  const held = waitingRate || Boolean(change);
                  const current = changeDetail.get(t.id!);
                  const proposed = change && change.proposed && typeof change.proposed === "object" && !Array.isArray(change.proposed)
                    ? change.proposed as Record<string, unknown>
                    : null;
                  const lines = reviewLines(current, proposed, names);
                  const formValues = overlayProposal(
                    {
                      trip_no: t.trip_no ?? "", planned_for: t.planned_for ?? "",
                      customer_id: t.customer_id ?? "", vehicle_id: t.vehicle_id ?? "",
                      driver_id: t.driver_id ?? "", origin: t.origin ?? "",
                      destination: t.destination ?? "", distance_km: t.distance_km ?? "",
                      cargo_type: current?.cargo_type ?? "",
                      weight_tons: current?.weight_tons ?? "",
                      trailer_id: current?.trailer_id ?? "",
                      seal_no: current?.seal_no ?? "",
                      notes: current?.notes ?? "",
                      agreed_rate: showMoney ? (t.agreed_rate ?? "") : "",
                      card_rate: showMoney ? (t.card_rate ?? "") : "",
                      other_charges: showMoney ? (t.other_charges ?? "") : "",
                      subcontracted: showMoney ? Boolean(commercialByTrip.get(t.id!)?.subcontracted) : false,
                      carrier_cost: showMoney ? (commercialByTrip.get(t.id!)?.carrier_cost ?? "") : "",
                    },
                    driverRole ? proposed : null,
                  );
                  return (
                    <Tr
                      key={t.id}
                      className={
                        held
                          ? "bg-warn-50/80 dark:bg-warn-500/10"
                          : pinOrder.has(t.id!)
                            ? "bg-brand-50/70 dark:bg-brand-900/25"
                            : undefined
                      }
                    >
                      <Td>
                        <div className="flex items-start gap-1">
                          <PinButton tripId={t.id!} pinned={pinOrder.has(t.id!)} />
                          <div>
                            <Link
                              href={`/trips/${t.id}`}
                              className="font-mono text-[0.8rem] font-medium text-brand-600 hover:underline dark:text-brand-300"
                            >
                              {t.trip_no}
                            </Link>
                            <span className="block text-[0.72rem] text-[var(--text-faint)]">
                              {shortDate(t.planned_for)}
                            </span>
                            {held ? (
                              <Badge tone="warn">Awaiting approval</Badge>
                            ) : null}
                          </div>
                        </div>
                      </Td>
                      <Td>
                        <span className="text-[0.85rem]">
                          {t.origin} <span className="text-[var(--text-faint)]">→</span>{" "}
                          {t.destination}
                        </span>
                        {showMoney && t.under_rate ? (
                          <span className="mt-0.5 flex items-center gap-1 text-[0.7rem] text-warn-600 dark:text-warn-300">
                            <AlertTriangle className="size-3" />
                            Below rate card ({money(t.card_rate)})
                          </span>
                        ) : null}
                      </Td>
                      <Td className="text-[0.85rem]">{t.customer_name}</Td>
                      <Td>
                        <span className="block font-mono text-[0.76rem]">{t.vehicle_code}</span>
                        <span className="block text-[0.74rem] text-[var(--text-faint)]">
                          {t.driver_name}
                        </span>
                      </Td>
                      <Td>
                        <TripStateBadge state={t.state!} />
                      </Td>
                      <Td align="right" className="text-[0.82rem]">
                        {num(t.actual_km)} km
                      </Td>
                      <Td align="right">
                        {Number(t.detention_hours) > 0 ? (
                          <Badge tone="warn">{hours(t.detention_hours)}</Badge>
                        ) : (
                          <span className="text-[var(--text-faint)]">—</span>
                        )}
                      </Td>
                      {showMoney ? (
                        <Td align="right" className="font-medium">
                          {money(t.revenue)}
                        </Td>
                      ) : null}
                      {showMoney ? (
                        <Td
                          align="right"
                          className={
                            m >= 0
                              ? "font-medium text-good-500 dark:text-good-300"
                              : "font-medium text-crit-500 dark:text-crit-300"
                          }
                        >
                          {money(m)}
                        </Td>
                      ) : null}
                      <Td align="right">
                        {waitingRate && office ? (
                          <ApproveTripButton tripId={t.id!} tripNo={t.trip_no!} />
                        ) : change && office ? (
                          <ReviewChangeButton requestId={change.id} tripNo={t.trip_no!} lines={lines} />
                        ) : waitingRate || !(office || (driverRole && driverMayAdvance(t.state!))) ? (
                          invoicing && !held ? <InvoiceButton tripId={t.id!} state={t.state!} /> : null
                        ) : (
                          <AdvanceButton tripId={t.id!} state={t.state!} variant="secondary" />
                        )}
                      </Td>
                      <Td align="right">
                        {canCreateTrip(role) ? (
                          <RowMenu
                            table="trips"
                            id={t.id!}
                            subject={t.trip_no!}
                            voidLabel="Void trip"
                            canVoid={office}
                            fields={driverRole ? driverEditFields : fields}
                            editTitle={driverRole && !waitingRate ? "Propose a change" : undefined}
                            propose={driverRole && !waitingRate}
                            initial={formValues}
                          />
                        ) : null}
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          ) : (
            <Empty title="No trips match" hint="Clear a filter, or widen the dates." />
          )}
        </Card>
      </Reveal>
    </div>
  );
}
