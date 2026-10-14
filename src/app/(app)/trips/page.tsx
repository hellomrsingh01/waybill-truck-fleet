import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Table, Th, Td, Tr, Empty, Badge, PageHeader } from "@/components/ui/primitives";
import { TripStateBadge } from "@/components/ui/trip-state";
import { Reveal } from "@/components/ui/stat";
import { RowMenu } from "@/components/ui/crud";
import { tripFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { today } from "@/lib/options";
import { money, shortDate, num, hours } from "@/lib/format";
import { TripFilter } from "./filter";
import { AdvanceButton } from "./state-control";
import { NewTripButton } from "./new-trip";

export const dynamic = "force-dynamic";

export default async function TripsPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>;
}) {
  const { state } = await searchParams;
  const supabase = await createClient();

  let q = supabase
    .from("trip_margin")
    .select("*")
    .order("planned_for", { ascending: false })
    .limit(200);

  if (state === "live") {
    q = q.in("state", [
      "assigned", "accepted", "at_loading", "loaded", "in_transit", "at_unloading",
    ]);
  } else if (state === "unbilled") {
    q = q.in("state", ["delivered", "pod_uploaded", "verified"]);
  } else if (state === "under_rate") {
    q = q.eq("under_rate", true);
  }

  const [
    { data: trips },
    { data: customers },
    { data: vehicles },
    { data: drivers },
    { data: profile },
  ] = await Promise.all([
    q,
    supabase.from("customers").select("id, code, name").is("deleted_at", null).eq("is_active", true).order("name"),
    supabase.from("vehicles").select("id, code, plate, kind").is("deleted_at", null).order("code"),
    supabase.from("drivers").select("id, code, full_name").is("deleted_at", null).eq("status", "active").order("code"),
    supabase.from("profiles").select("tenant_id").single(),
  ]);

  const { data: suggestedNo } = profile
    ? await supabase.rpc("next_trip_no", { p_tenant: profile.tenant_id })
    : { data: null };

  const rows = trips ?? [];

  const fields = tripFields(
    toOptions(customers, (c) => `${c.code} · ${c.name}`),
    toOptions((vehicles ?? []).filter((v) => v.kind === "truck"), (v) => `${v.code} · ${v.plate}`),
    toOptions((vehicles ?? []).filter((v) => v.kind === "trailer"), (v) => `${v.code} · ${v.plate}`),
    toOptions(drivers, (d) => `${d.code} · ${d.full_name}`),
  );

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
        subtitle="Every job from creation to payment. Margin is computed from the trip's own timestamps and costs, not entered by hand."
        action={
          <NewTripButton
            fields={fields}
            defaults={{ trip_no: suggestedNo ?? "", planned_for: today(), subcontracted: false }}
          />
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <TripFilter active={state ?? "all"} />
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
                  <Th align="right">Revenue</Th>
                  <Th align="right">Margin</Th>
                  <Th align="right">Next step</Th>
                  <Th align="right"></Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => {
                  const m = Number(t.margin ?? 0);
                  return (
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
                        <span className="text-[0.85rem]">
                          {t.origin} <span className="text-[var(--text-faint)]">→</span>{" "}
                          {t.destination}
                        </span>
                        {t.under_rate ? (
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
                      <Td align="right" className="font-medium">
                        {money(t.revenue)}
                      </Td>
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
                      <Td align="right">
                        <AdvanceButton tripId={t.id!} state={t.state!} variant="secondary" />
                      </Td>
                      <Td align="right">
                        <RowMenu
                          table="trips"
                          id={t.id!}
                          subject={t.trip_no!}
                          voidLabel="Void trip"
                          fields={fields}
                          initial={{
                            trip_no: t.trip_no ?? "", planned_for: t.planned_for ?? "",
                            customer_id: t.customer_id ?? "", vehicle_id: t.vehicle_id ?? "",
                            driver_id: t.driver_id ?? "", origin: t.origin ?? "",
                            destination: t.destination ?? "", distance_km: t.distance_km ?? "",
                            agreed_rate: t.agreed_rate ?? "", card_rate: t.card_rate ?? "",
                            other_charges: t.other_charges ?? "",
                          }}
                        />
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          ) : (
            <Empty title="No trips match this filter" hint="Try a different view." />
          )}
        </Card>
      </Reveal>
    </div>
  );
}
