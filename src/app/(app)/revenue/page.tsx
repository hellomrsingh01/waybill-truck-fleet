import Link from "next/link";
import { TrendingUp, Clock, AlertCircle, Banknote, ArrowUpRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { FilterChips, SearchBox, ExportButton } from "@/components/ui/toolbar";
import { MarginChart, type Point } from "@/components/charts/margin-chart";
import { money, money2, num, pct, shortDate, isoDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function RevenuePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const { view = "all", q } = await searchParams;
  const supabase = await createClient();

  const [{ data: lines }, { data: margins }, { data: customerPnl }] = await Promise.all([
    supabase.from("revenue_lines").select("*").order("issued_on", { ascending: false }),
    supabase.from("trip_margin").select("planned_for, revenue, margin"),
    supabase.from("customer_pnl").select("*").order("revenue", { ascending: false }),
  ]);

  const all = lines ?? [];
  const counts = {
    all: all.length,
    unpaid: all.filter((r) => Number(r.outstanding) > 0).length,
    paid: all.filter((r) => Number(r.outstanding) <= 0).length,
  };

  let rows = all;
  if (view === "unpaid") rows = all.filter((r) => Number(r.outstanding) > 0);
  else if (view === "paid") rows = all.filter((r) => Number(r.outstanding) <= 0);
  if (q) {
    const needle = q.toLowerCase();
    rows = rows.filter((r) =>
      [r.invoice_no, r.customer_name].some((x) => String(x ?? "").toLowerCase().includes(needle)));
  }

  const invoiced = all.reduce((a, r) => a + Number(r.total ?? 0), 0);
  const collected = all.reduce((a, r) => a + Number(r.paid_amount ?? 0), 0);
  const outstanding = all.reduce((a, r) => a + Number(r.outstanding ?? 0), 0);
  const detention = all.reduce((a, r) => a + Number(r.detention ?? 0), 0);

  // weekly revenue and margin, the same shape the dashboard uses
  const byWeek = new Map<string, Point>();
  (margins ?? []).forEach((m) => {
    if (!m.planned_for) return;
    const d = new Date(m.planned_for);
    const monday = new Date(d);
    monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const key = isoDate(monday);
    const row = byWeek.get(key) ?? {
      label: monday.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
      revenue: 0, margin: 0,
    };
    row.revenue += Number(m.revenue ?? 0);
    row.margin += Number(m.margin ?? 0);
    byWeek.set(key, row);
  });
  const chart = [...byWeek.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v);

  const csv = rows.map((r) => ({
    invoice_no: r.invoice_no, customer: r.customer_name, issued_on: r.issued_on,
    due_on: r.due_on, net: r.subtotal, tax: r.tax_amount, total: r.total,
    paid: r.paid_amount, outstanding: r.outstanding, detention: r.detention,
  }));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Finance &amp; accounting"
        title="Revenue"
        subtitle="What the fleet has billed, what has actually landed, and how much of it came from waiting time that most operators never invoice at all."
        action={<ExportButton rows={csv} filename="revenue" />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Invoiced" value={invoiced} format="money" icon={<TrendingUp className="size-4" />} />
        <StatTile label="Collected" value={collected} format="money" tone="good" icon={<Banknote className="size-4" />} delay={0.05}
          hint={invoiced ? `${pct((collected / invoiced) * 100)} of billings` : undefined} />
        <StatTile label="Outstanding" value={outstanding} format="money" tone={outstanding ? "warn" : "good"} icon={<Clock className="size-4" />} delay={0.1} />
        <StatTile label="Detention recovered" value={detention} format="money" tone="good" icon={<AlertCircle className="size-4" />} delay={0.15}
          hint="Billed from arrival timestamps" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Reveal delay={0.2}>
          <Card className="h-full">
            <CardHeader title="Revenue and margin" subtitle="Weekly"
              action={
                <div className="flex items-center gap-3 text-[0.75rem] text-[var(--text-soft)]">
                  <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-brand-500" /> Revenue</span>
                  <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-good-500" /> Margin</span>
                </div>
              } />
            {chart.length ? <MarginChart data={chart} /> : <Empty title="No trips yet" />}
          </Card>
        </Reveal>

        <Reveal delay={0.26}>
          <Card className="h-full overflow-hidden">
            <CardHeader title="By customer" subtitle="Ranked by revenue"
              action={
                <Link href="/customers" className="flex items-center gap-1 text-[0.8rem] font-medium text-brand-600 hover:underline dark:text-brand-300">
                  Accounts <ArrowUpRight className="size-3.5" />
                </Link>
              } />
            <Table>
              <thead>
                <tr><Th>Customer</Th><Th align="right">Trips</Th><Th align="right">Revenue</Th><Th align="right">Margin</Th></tr>
              </thead>
              <tbody>
                {(customerPnl ?? []).filter((c) => Number(c.revenue) > 0).map((c) => (
                  <Tr key={c.id}>
                    <Td className="text-[0.86rem]">{c.name}</Td>
                    <Td align="right">{num(c.trip_count)}</Td>
                    <Td align="right">{money(c.revenue)}</Td>
                    <Td align="right" className="font-medium text-good-500 dark:text-good-300">
                      {money(c.margin)}
                    </Td>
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
          { key: "unpaid", label: "Outstanding", count: counts.unpaid },
          { key: "paid", label: "Settled", count: counts.paid },
        ]} />
        <SearchBox placeholder="Search invoices…" />
      </div>

      <Reveal delay={0.32}>
        <Card className="mt-3 overflow-hidden">
          {rows.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Invoice</Th><Th>Customer</Th><Th align="right">Issued</Th><Th align="right">Due</Th>
                  <Th align="right">Net</Th><Th align="right">Detention</Th><Th align="right">Tax</Th>
                  <Th align="right">Total</Th><Th align="right">Outstanding</Th><Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 60).map((r) => (
                  <Tr key={r.id}>
                    <Td className="font-mono text-[0.8rem] font-medium">{r.invoice_no}</Td>
                    <Td className="text-[0.85rem]">{r.customer_name}</Td>
                    <Td align="right" className="text-[0.82rem]">{shortDate(r.issued_on)}</Td>
                    <Td align="right" className="text-[0.82rem]">{shortDate(r.due_on)}</Td>
                    <Td align="right">{money2(r.subtotal)}</Td>
                    <Td align="right" className={Number(r.detention) ? "text-good-500 dark:text-good-300" : "text-[var(--text-faint)]"}>
                      {Number(r.detention) ? money2(r.detention) : "—"}
                    </Td>
                    <Td align="right" className="text-[var(--text-soft)]">{money2(r.tax_amount)}</Td>
                    <Td align="right" className="font-medium">{money2(r.total)}</Td>
                    <Td align="right" className={Number(r.outstanding) > 0 ? "font-medium text-warn-600 dark:text-warn-300" : ""}>
                      {Number(r.outstanding) > 0 ? money2(r.outstanding) : "—"}
                    </Td>
                    <Td>
                      <Badge tone={r.status === "paid" ? "good" : r.status === "part_paid" ? "warn" : "brand"}>
                        {String(r.status).replace("_", " ")}
                      </Badge>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : <Empty title="No invoices match" />}
        </Card>
      </Reveal>
    </div>
  );
}
