import Link from "next/link";
import { TrendingUp, Route as RouteIcon, Gauge, ArrowUpRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { ExportButton } from "@/components/ui/toolbar";
import { money, money2, num, pct } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const supabase = await createClient();

  const [{ data: margins }, { data: vehiclePnl }, { data: drivers }, { data: periods }] =
    await Promise.all([
      supabase.from("trip_margin").select("*"),
      supabase.from("vehicle_pnl").select("*").order("margin", { ascending: false }),
      supabase.from("drivers").select("id, code, full_name, status").is("deleted_at", null),
      supabase.from("periods").select("*").order("year", { ascending: false }).order("month", { ascending: false }),
    ]);

  const trips = margins ?? [];

  /* ---- route profitability: the question "which lanes actually pay" ---- */
  const routes = new Map<string, { route: string; trips: number; revenue: number; margin: number; km: number }>();
  trips.forEach((t) => {
    const key = `${t.origin} → ${t.destination}`;
    const r = routes.get(key) ?? { route: key, trips: 0, revenue: 0, margin: 0, km: 0 };
    r.trips += 1;
    r.revenue += Number(t.revenue ?? 0);
    r.margin += Number(t.margin ?? 0);
    r.km += Number(t.actual_km ?? 0);
    routes.set(key, r);
  });
  const routeRows = [...routes.values()].sort((a, b) => b.margin - a.margin);

  /* ---- driver scorecard ---- */
  const byDriver = new Map<string, { trips: number; revenue: number; margin: number; km: number; pod: number }>();
  trips.forEach((t) => {
    if (!t.driver_id) return;
    const d = byDriver.get(t.driver_id) ?? { trips: 0, revenue: 0, margin: 0, km: 0, pod: 0 };
    d.trips += 1;
    d.revenue += Number(t.revenue ?? 0);
    d.margin += Number(t.margin ?? 0);
    d.km += Number(t.actual_km ?? 0);
    if (["pod_uploaded", "verified", "invoiced", "paid"].includes(String(t.state))) d.pod += 1;
    byDriver.set(t.driver_id, d);
  });
  const driverRows = (drivers ?? [])
    .map((d) => ({ ...d, ...(byDriver.get(d.id) ?? { trips: 0, revenue: 0, margin: 0, km: 0, pod: 0 }) }))
    .filter((d) => d.trips > 0)
    .sort((a, b) => b.margin - a.margin);

  const totalRevenue = trips.reduce((a, t) => a + Number(t.revenue ?? 0), 0);
  const totalMargin = trips.reduce((a, t) => a + Number(t.margin ?? 0), 0);
  const totalKm = trips.reduce((a, t) => a + Number(t.actual_km ?? 0), 0);

  const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Governance"
        title="Reports"
        subtitle="The questions an owner actually asks: which lanes pay, which trucks earn their keep, which customers are being served at a loss, and who is driving well."
        action={<ExportButton rows={routeRows} filename="route-profitability" />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Revenue, all time" value={totalRevenue} format="money" icon={<TrendingUp className="size-4" />} />
        <StatTile label="Gross margin" value={totalMargin} format="money" tone="good" delay={0.05} />
        <StatTile label="Distance covered" value={totalKm} format="km" icon={<Gauge className="size-4" />} delay={0.1} />
        <StatTile
          label="Revenue per kilometre"
          value={totalKm ? totalRevenue / totalKm : 0}
          format="money" icon={<RouteIcon className="size-4" />} delay={0.15}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Reveal delay={0.2}>
          <Card className="h-full overflow-hidden">
            <CardHeader title="Route profitability" subtitle="Ranked by contribution, not by revenue" />
            {routeRows.length ? (
              <Table>
                <thead>
                  <tr><Th>Lane</Th><Th align="right">Trips</Th><Th align="right">Revenue</Th><Th align="right">Margin</Th><Th align="right">Per km</Th></tr>
                </thead>
                <tbody>
                  {routeRows.map((r) => (
                    <Tr key={r.route}>
                      <Td className="text-[0.85rem]">{r.route}</Td>
                      <Td align="right">{num(r.trips)}</Td>
                      <Td align="right">{money(r.revenue)}</Td>
                      <Td align="right" className={r.margin >= 0 ? "font-medium text-good-500 dark:text-good-300" : "font-medium text-crit-500 dark:text-crit-300"}>
                        {money(r.margin)}
                      </Td>
                      <Td align="right">{r.km ? money2(r.margin / r.km) : "—"}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : <Empty title="No completed trips yet" />}
          </Card>
        </Reveal>

        <Reveal delay={0.26}>
          <Card className="h-full overflow-hidden">
            <CardHeader
              title="Driver scorecard"
              subtitle="Paperwork compliance and margin earned, so a bonus can rest on something other than impression"
              action={
                <Link href="/drivers" className="flex items-center gap-1 text-[0.8rem] font-medium text-brand-600 hover:underline dark:text-brand-300">
                  Drivers <ArrowUpRight className="size-3.5" />
                </Link>
              }
            />
            {driverRows.length ? (
              <Table>
                <thead>
                  <tr><Th>Driver</Th><Th align="right">Trips</Th><Th align="right">Distance</Th><Th align="right">Margin earned</Th><Th align="right">POD filed</Th></tr>
                </thead>
                <tbody>
                  {driverRows.map((d) => {
                    const podPct = d.trips ? (d.pod / d.trips) * 100 : 0;
                    return (
                      <Tr key={d.id}>
                        <Td>
                          <span className="block text-[0.86rem] font-medium">{d.full_name}</span>
                          <span className="block font-mono text-[0.72rem] text-[var(--text-faint)]">{d.code}</span>
                        </Td>
                        <Td align="right">{num(d.trips)}</Td>
                        <Td align="right">{num(d.km)} km</Td>
                        <Td align="right" className="font-medium">{money(d.margin)}</Td>
                        <Td align="right">
                          <Badge tone={podPct >= 95 ? "good" : podPct >= 80 ? "warn" : "crit"}>
                            {pct(podPct, 0)}
                          </Badge>
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
            ) : <Empty title="No driver activity yet" />}
          </Card>
        </Reveal>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Reveal delay={0.32}>
          <Card className="h-full overflow-hidden">
            <CardHeader title="Vehicle contribution" subtitle="Which trucks earn, and what each kilometre costs" />
            <Table>
              <thead>
                <tr><Th>Truck</Th><Th align="right">Trips</Th><Th align="right">Revenue</Th><Th align="right">Margin</Th><Th align="right">Cost / km</Th></tr>
              </thead>
              <tbody>
                {(vehiclePnl ?? []).filter((v) => Number(v.trip_count) > 0).map((v) => (
                  <Tr key={v.id}>
                    <Td className="font-mono text-[0.8rem]">{v.code}</Td>
                    <Td align="right">{num(v.trip_count)}</Td>
                    <Td align="right">{money(v.revenue)}</Td>
                    <Td align="right" className="font-medium text-good-500 dark:text-good-300">{money(v.margin)}</Td>
                    <Td align="right">{v.cost_per_km ? money2(v.cost_per_km) : "—"}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </Reveal>

        <Reveal delay={0.38}>
          <Card className="h-full overflow-hidden">
            <CardHeader title="Monthly profit and loss" subtitle="As agreed and locked by the partners" />
            {periods?.length ? (
              <Table>
                <thead>
                  <tr><Th>Month</Th><Th align="right">Revenue</Th><Th align="right">Costs</Th><Th align="right">Net</Th><Th align="right">Margin</Th><Th>State</Th></tr>
                </thead>
                <tbody>
                  {periods.map((p) => {
                    const net = Number(p.net_profit ?? 0);
                    const mp = Number(p.revenue) ? (net / Number(p.revenue)) * 100 : 0;
                    return (
                      <Tr key={p.id}>
                        <Td className="font-medium">{MONTHS[p.month - 1]} {p.year}</Td>
                        <Td align="right">{money(p.revenue)}</Td>
                        <Td align="right">{money(p.expenses)}</Td>
                        <Td align="right" className={net >= 0 ? "font-medium text-good-500 dark:text-good-300" : "font-medium text-crit-500 dark:text-crit-300"}>
                          {money(net)}
                        </Td>
                        <Td align="right">
                          <Badge tone={mp >= 12 ? "good" : mp >= 5 ? "warn" : "crit"}>{pct(mp)}</Badge>
                        </Td>
                        <Td><Badge tone={p.status === "closed" ? "good" : "warn"}>{p.status.replace("_", " ")}</Badge></Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
            ) : (
              <Empty title="No closed periods yet" hint="Close a month from the partner ledger to build this up." />
            )}
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
