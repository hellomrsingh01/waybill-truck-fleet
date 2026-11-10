import { Fuel, AlertTriangle, Gauge } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { CreateButton, RowMenu } from "@/components/ui/crud";
import { ExportButton } from "@/components/ui/toolbar";
import { fuelFields, without } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { nowLocal } from "@/lib/options";
import { money2, num, dateTime } from "@/lib/format";
import { canWriteOps, isMechanic } from "@/lib/roles";

export const dynamic = "force-dynamic";

export default async function FuelPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  const mechanic = isMechanic(me?.role);
  const canWrite = canWriteOps(me?.role);
  const [{ data: logs }, { data: vehicles }, { data: drivers }, { data: trips }] = await Promise.all([
    supabase.from("fuel_logs").select("*, vehicles(code, plate, baseline_l_per_100km), drivers(full_name)")
      .is("deleted_at", null).order("filled_at", { ascending: false }).limit(120),
    supabase.from("vehicles").select("id, code, plate, baseline_l_per_100km").eq("kind", "truck").is("deleted_at", null).order("code"),
    supabase.from("drivers").select("id, code, full_name").is("deleted_at", null).order("code"),
    supabase.from("trips").select("id, trip_no, origin, destination").is("deleted_at", null)
      .order("planned_for", { ascending: false }).limit(80),
  ]);

  const rows = logs ?? [];
  const anomalies = rows.filter((f) => f.is_anomaly);
  const totalSpend = rows.reduce((a, f) => a + Number(f.amount ?? 0), 0);
  const totalLitres = rows.reduce((a, f) => a + Number(f.litres ?? 0), 0);
  const fields = (() => {
    const all = fuelFields(
      toOptions(vehicles, (v) => `${v.code} · ${v.plate}`),
      toOptions(drivers, (d) => `${d.code} · ${d.full_name}`),
      toOptions(trips, (t) => `${t.trip_no} · ${t.origin} → ${t.destination}`),
    );
    return mechanic ? without(all, ["unit_price"]) : all;
  })();
  const csv = rows.map((f) => ({
    filled_at: f.filled_at, vehicle: (f.vehicles as { code: string } | null)?.code ?? "",
    litres: f.litres, amount: f.amount, odometer: f.odometer,
    l_per_100km: f.l_per_100km, variance_pct: f.variance_pct, anomaly: f.is_anomaly,
  }));
  const scored = rows.filter((f) => f.l_per_100km !== null);
  const avg = scored.length
    ? scored.reduce((a, f) => a + Number(f.l_per_100km), 0) / scored.length
    : 0;

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Workshop"
        title="Fuel"
        subtitle="Every truck builds its own consumption baseline from odometer readings. A fill that breaks the pattern surfaces here — which is how siphoning, invented receipts and fills that never reached the tank become visible."
        action={
          <>
            <ExportButton rows={csv} filename="fuel" />
            {canWrite ? (
            <CreateButton table="fuel_logs" label="Log fill" fields={fields}
              title="Log a fuel fill"
              description="The odometer reading is what makes consumption measurable. Without it this fill cannot be scored against the baseline."
              defaults={{ filled_at: nowLocal(), unit_price: 2.88 }} />
            ) : null}
          </>
        }
      />

      <div className={`grid grid-cols-2 gap-3 ${mechanic ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
        {mechanic ? null : (
        <StatTile label="Fuel spend" value={totalSpend} format="money" icon={<Fuel className="size-4" />} />
        )}
        <StatTile label="Litres purchased" value={totalLitres} format="int" delay={0.05} />
        <StatTile label="Fleet average" value={avg} format="pct" hint="litres per 100 km" icon={<Gauge className="size-4" />} delay={0.1} />
        <StatTile label="Fills outside baseline" value={anomalies.length} format="int" tone={anomalies.length ? "crit" : "good"} icon={<AlertTriangle className="size-4" />} delay={0.15} />
      </div>

      {anomalies.length ? (
        <Reveal delay={0.2}>
          <Card className="mt-4 overflow-hidden">
            <CardHeader
              title="Outside baseline"
              subtitle="Compared against each truck's own history, not a fleet average"
              action={<Badge tone="crit">{anomalies.length}</Badge>}
            />
            <Table>
              <thead>
                <tr>
                  <Th>When</Th><Th>Truck</Th><Th>Driver</Th><Th align="right">Litres</Th>
                  <Th align="right">Distance</Th><Th align="right">Actual</Th>
                  <Th align="right">Baseline</Th><Th align="right">Variance</Th>
                  {mechanic ? null : <Th align="right">Cost</Th>}
                </tr>
              </thead>
              <tbody>
                {anomalies.map((f) => {
                  const v = f.vehicles as { code: string; baseline_l_per_100km: number } | null;
                  return (
                    <Tr key={f.id}>
                      <Td className="whitespace-nowrap text-[0.82rem]">{dateTime(f.filled_at)}</Td>
                      <Td className="font-mono text-[0.8rem]">{v?.code}</Td>
                      <Td className="text-[0.82rem]">{(f.drivers as { full_name: string } | null)?.full_name ?? "—"}</Td>
                      <Td align="right">{num(f.litres, 1)}</Td>
                      <Td align="right">{num(f.km_since_last)} km</Td>
                      <Td align="right" className="font-medium">{num(f.l_per_100km, 1)}</Td>
                      <Td align="right" className="text-[var(--text-soft)]">{num(v?.baseline_l_per_100km, 1)}</Td>
                      <Td align="right">
                        <Badge tone="crit">
                          {Number(f.variance_pct) > 0 ? "+" : ""}{num(f.variance_pct, 0)}%
                        </Badge>
                      </Td>
                      {mechanic ? null : <Td align="right" className="font-medium">{money2(f.amount)}</Td>}
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        </Reveal>
      ) : null}

      <Reveal delay={0.26}>
        <Card className="mt-4 overflow-hidden">
          <CardHeader title="Baselines" subtitle="What each truck should consume, from its own record" />
          <div className="grid gap-px bg-[var(--line)] sm:grid-cols-2 lg:grid-cols-5">
            {(vehicles ?? []).map((v) => (
              <div key={v.id} className="bg-[var(--surface)] px-5 py-4">
                <p className="font-mono text-[0.78rem] text-[var(--text-faint)]">{v.code}</p>
                <p className="mt-1 font-display text-[1.5rem] font-bold leading-none tnum">
                  {num(v.baseline_l_per_100km, 1)}
                </p>
                <p className="mt-0.5 text-[0.72rem] text-[var(--text-faint)]">L / 100 km</p>
              </div>
            ))}
          </div>
        </Card>
      </Reveal>

      <Reveal delay={0.32}>
        <Card className="mt-4 overflow-hidden">
          <CardHeader title="All fills" />
          {rows.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>When</Th><Th>Truck</Th><Th>Station</Th><Th align="right">Litres</Th>
                  <Th align="right">L/100km</Th><Th align="right">Odometer</Th>
                  <Th>Receipt</Th>
                  {mechanic ? null : <Th align="right">Cost</Th>}
                  {canWrite ? <Th align="right"></Th> : null}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 50).map((f) => (
                  <Tr key={f.id}>
                    <Td className="whitespace-nowrap text-[0.82rem]">{dateTime(f.filled_at)}</Td>
                    <Td className="font-mono text-[0.8rem]">{(f.vehicles as { code: string } | null)?.code}</Td>
                    <Td className="text-[0.82rem] text-[var(--text-soft)]">{f.station}</Td>
                    <Td align="right">
                      {num(f.litres, 1)}
                      {f.full_tank ? <span className="mt-0.5 block text-[0.68rem] font-medium text-good-600 dark:text-good-300">Full tank</span> : null}
                    </Td>
                    <Td align="right" className={f.is_anomaly ? "font-medium text-crit-500 dark:text-crit-300" : ""}>
                      {f.l_per_100km ? num(f.l_per_100km, 1) : "—"}
                    </Td>
                    <Td align="right" className="text-[var(--text-soft)]">{num(f.odometer)}</Td>
                    <Td>{f.receipt_path ? <Badge tone="good">Yes</Badge> : <Badge tone="warn">Missing</Badge>}</Td>
                    {mechanic ? null : <Td align="right" className="font-medium">{money2(f.amount)}</Td>}
                    {canWrite ? (
                    <Td align="right">
                      <RowMenu table="fuel_logs" id={f.id} fields={fields}
                        subject={`${num(f.litres, 1)} L at ${f.station ?? "—"}`}
                        voidLabel="Void fill"
                        initial={{
                          vehicle_id: f.vehicle_id, driver_id: f.driver_id ?? "",
                          trip_id: f.trip_id ?? "", filled_at: String(f.filled_at).slice(0, 16),
                          litres: f.litres, unit_price: f.unit_price, odometer: f.odometer ?? "",
                          station: f.station ?? "", receipt_path: f.receipt_path ?? "",
                          full_tank: f.full_tank,
                        }} />
                    </Td>
                    ) : null}
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : <Empty title="No fuel logged" />}
        </Card>
      </Reveal>
    </div>
  );
}
