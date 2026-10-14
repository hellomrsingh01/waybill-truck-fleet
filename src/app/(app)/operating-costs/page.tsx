import { Coins, Truck, Building2, ReceiptText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { FilterChips, SearchBox, ExportButton } from "@/components/ui/toolbar";
import { money, money2, num, pct, shortDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function OperatingCostsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const { view = "all", q } = await searchParams;
  const supabase = await createClient();

  const [{ data: costs }, { data: vehiclePnl }] = await Promise.all([
    supabase.from("operating_costs").select("*").eq("status", "approved")
      .order("spent_on", { ascending: false }),
    supabase.from("vehicle_pnl").select("*"),
  ]);

  const all = costs ?? [];
  const counts = {
    all: all.length,
    direct: all.filter((c) => !c.is_overhead).length,
    overhead: all.filter((c) => c.is_overhead).length,
  };

  let rows = all;
  if (view === "direct") rows = all.filter((c) => !c.is_overhead);
  else if (view === "overhead") rows = all.filter((c) => c.is_overhead);
  if (q) {
    const needle = q.toLowerCase();
    rows = rows.filter((c) =>
      [c.description, c.category, c.vehicle_code, c.driver_name, c.vendor_name, c.trip_no]
        .some((x) => String(x ?? "").toLowerCase().includes(needle)));
  }

  const total = all.reduce((a, c) => a + Number(c.amount ?? 0), 0);
  const overheadTotal = all.filter((c) => c.is_overhead).reduce((a, c) => a + Number(c.amount ?? 0), 0);

  // by category
  const byCat = new Map<string, { label: string; total: number; count: number; overhead: boolean }>();
  all.forEach((c) => {
    const key = c.category ?? "Uncategorised";
    const e = byCat.get(key) ?? { label: key, total: 0, count: 0, overhead: !!c.is_overhead };
    e.total += Number(c.amount ?? 0);
    e.count += 1;
    byCat.set(key, e);
  });
  const categories = [...byCat.values()].sort((a, b) => b.total - a.total);

  // by vehicle, including the distance that makes cost-per-km meaningful
  const kmByVehicle = new Map((vehiclePnl ?? []).map((v) => [v.id, Number(v.total_km ?? 0)]));
  const byVeh = new Map<string, { code: string; plate: string; total: number; count: number; km: number }>();
  all.forEach((c) => {
    if (!c.vehicle_id) return;
    const e = byVeh.get(c.vehicle_id) ?? {
      code: c.vehicle_code ?? "—", plate: c.plate ?? "", total: 0, count: 0,
      km: kmByVehicle.get(c.vehicle_id) ?? 0,
    };
    e.total += Number(c.amount ?? 0);
    e.count += 1;
    byVeh.set(c.vehicle_id, e);
  });
  const vehicles = [...byVeh.values()].sort((a, b) => b.total - a.total);

  const csv = rows.map((c) => ({
    date: c.spent_on, description: c.description, category: c.category,
    vehicle: c.vehicle_code, driver: c.driver_name, trip: c.trip_no,
    supplier: c.vendor_name, method: c.method, amount: c.amount,
    receipt: c.has_receipt ? "yes" : "no",
  }));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Finance &amp; accounting"
        title="Operating costs"
        subtitle="Approved spend, cut by category and by vehicle. Direct costs follow a trip; overheads are the ones that carry on whether the trucks move or not."
        action={<ExportButton rows={csv} filename="operating-costs" />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Approved spend" value={total} format="money" icon={<Coins className="size-4" />} />
        <StatTile label="Direct, per trip" value={total - overheadTotal} format="money" icon={<Truck className="size-4" />} delay={0.05}
          hint={total ? `${pct(((total - overheadTotal) / total) * 100)} of spend` : undefined} />
        <StatTile label="Overheads" value={overheadTotal} format="money" tone="warn" icon={<Building2 className="size-4" />} delay={0.1}
          hint={total ? `${pct((overheadTotal / total) * 100)} of spend` : undefined} />
        <StatTile label="Cost lines" value={all.length} format="int" icon={<ReceiptText className="size-4" />} delay={0.15} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Reveal delay={0.2}>
          <Card className="h-full overflow-hidden">
            <CardHeader title="By category" subtitle="Where the money goes" />
            <Table>
              <thead>
                <tr><Th>Category</Th><Th align="right">Items</Th><Th align="right">Total</Th><Th align="right">Share</Th></tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <Tr key={c.label}>
                    <Td className="text-[0.88rem]">
                      {c.label}
                      {c.overhead ? <Badge tone="warn" className="ml-2">overhead</Badge> : null}
                    </Td>
                    <Td align="right">{num(c.count)}</Td>
                    <Td align="right" className="font-medium">{money(c.total)}</Td>
                    <Td align="right" className="text-[var(--text-soft)]">
                      {total ? pct((c.total / total) * 100, 0) : "—"}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </Reveal>

        <Reveal delay={0.26}>
          <Card className="h-full overflow-hidden">
            <CardHeader title="By vehicle" subtitle="What each truck costs to keep running" />
            <Table>
              <thead>
                <tr><Th>Truck</Th><Th align="right">Items</Th><Th align="right">Distance</Th><Th align="right">Cost</Th><Th align="right">Per km</Th></tr>
              </thead>
              <tbody>
                {vehicles.map((v) => (
                  <Tr key={v.code}>
                    <Td>
                      <span className="block font-mono text-[0.8rem] font-medium">{v.code}</span>
                      <span className="block text-[0.72rem] text-[var(--text-faint)]">{v.plate}</span>
                    </Td>
                    <Td align="right">{num(v.count)}</Td>
                    <Td align="right">{num(v.km)} km</Td>
                    <Td align="right" className="font-medium">{money(v.total)}</Td>
                    <Td align="right">{v.km ? money2(v.total / v.km) : "—"}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </Reveal>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <FilterChips options={[
          { key: "all", label: "All", count: counts.all },
          { key: "direct", label: "Direct", count: counts.direct },
          { key: "overhead", label: "Overheads", count: counts.overhead },
        ]} />
        <SearchBox placeholder="Search costs…" />
      </div>

      <Reveal delay={0.32}>
        <Card className="mt-3 overflow-hidden">
          {rows.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Date</Th><Th>Description</Th><Th>Category</Th><Th>Vehicle</Th>
                  <Th>Trip</Th><Th>Supplier</Th><Th>Receipt</Th><Th align="right">Amount</Th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 80).map((c) => (
                  <Tr key={c.id}>
                    <Td className="whitespace-nowrap text-[0.82rem]">{shortDate(c.spent_on)}</Td>
                    <Td className="max-w-[260px] truncate text-[0.85rem]">{c.description}</Td>
                    <Td className="text-[0.8rem] text-[var(--text-soft)]">{c.category}</Td>
                    <Td className="font-mono text-[0.78rem]">{c.vehicle_code ?? "—"}</Td>
                    <Td className="font-mono text-[0.76rem] text-[var(--text-soft)]">{c.trip_no ?? "—"}</Td>
                    <Td className="text-[0.8rem] text-[var(--text-soft)]">{c.vendor_name ?? "—"}</Td>
                    <Td>{c.has_receipt ? <Badge tone="good">Yes</Badge> : <Badge tone="warn">None</Badge>}</Td>
                    <Td align="right" className="font-medium">{money2(c.amount)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : <Empty title="No approved costs match" />}
        </Card>
      </Reveal>
    </div>
  );
}
