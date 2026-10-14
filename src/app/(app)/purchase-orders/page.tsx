import { ClipboardList, PackageCheck, Truck, Hourglass } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { CreateButton, RowMenu } from "@/components/ui/crud";
import { FilterChips, SearchBox, ExportButton } from "@/components/ui/toolbar";
import { poFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { today } from "@/lib/options";
import { money2, shortDate } from "@/lib/format";

export const dynamic = "force-dynamic";

const TONE: Record<string, "good" | "warn" | "brand" | "crit" | "neutral"> = {
  inquiry: "neutral", submitted: "warn", approved: "brand", rejected: "crit",
  ordered: "brand", partial: "warn", received: "good", cancelled: "neutral",
};
const OPEN = ["inquiry", "submitted", "approved", "ordered", "partial"];

export default async function PurchaseOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const { view = "all", q } = await searchParams;
  const supabase = await createClient();

  const [{ data: pos }, { data: vendors }, { data: vehicles }] = await Promise.all([
    supabase.from("purchase_orders")
      .select("*, vendors(name, code), vehicles(code, plate)")
      .is("deleted_at", null).order("ordered_on", { ascending: false }),
    supabase.from("vendors").select("id, code, name").is("deleted_at", null).order("name"),
    supabase.from("vehicles").select("id, code, plate").is("deleted_at", null).order("code"),
  ]);

  const all = pos ?? [];
  const counts = {
    all: all.length,
    open: all.filter((p) => OPEN.includes(p.status)).length,
    received: all.filter((p) => p.status === "received").length,
  };

  let rows = all;
  if (view === "open") rows = all.filter((p) => OPEN.includes(p.status));
  else if (view === "received") rows = all.filter((p) => p.status === "received");
  if (q) {
    const needle = q.toLowerCase();
    rows = rows.filter((p) =>
      [p.po_no, p.notes, (p.vendors as { name: string } | null)?.name]
        .some((x) => String(x ?? "").toLowerCase().includes(needle)));
  }

  const onOrder = all.filter((p) => OPEN.includes(p.status)).reduce((a, p) => a + Number(p.total ?? 0), 0);
  const fields = poFields(
    toOptions(vendors, (v) => `${v.code} · ${v.name}`),
    toOptions(vehicles, (v) => `${v.code} · ${v.plate}`),
  );
  const csv = rows.map((p) => ({
    po_no: p.po_no, supplier: (p.vendors as { name: string } | null)?.name ?? "",
    ordered_on: p.ordered_on, expected_on: p.expected_on, status: p.status, total: p.total,
  }));

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHeader
        eyebrow="Finance &amp; accounting"
        title="Purchase orders"
        subtitle="Parts, tyres and fuel committed but not yet billed. What is on order is money already spent in practice, even though it has not reached the ledger."
        action={
          <>
            <ExportButton rows={csv} filename="purchase-orders" />
            <CreateButton table="purchase_orders" label="New order" fields={fields}
              defaults={{ ordered_on: today(), status: "inquiry" }} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Orders" value={all.length} format="int" icon={<ClipboardList className="size-4" />} />
        <StatTile label="Committed, not billed" value={onOrder} format="money" tone={onOrder ? "warn" : "good"} icon={<Hourglass className="size-4" />} delay={0.05} />
        <StatTile label="Open" value={counts.open} format="int" icon={<Truck className="size-4" />} delay={0.1} />
        <StatTile label="Received" value={counts.received} format="int" tone="good" icon={<PackageCheck className="size-4" />} delay={0.15} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <FilterChips options={[
          { key: "all", label: "All", count: counts.all },
          { key: "open", label: "Open", count: counts.open },
          { key: "received", label: "Received", count: counts.received },
        ]} />
        <SearchBox placeholder="Search orders…" />
      </div>

      <Reveal delay={0.2}>
        <Card className="mt-3 overflow-hidden">
          {rows.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>PO</Th><Th>Supplier</Th><Th>Items</Th><Th>Vehicle</Th>
                  <Th align="right">Ordered</Th><Th align="right">Expected</Th>
                  <Th align="right">Total</Th><Th>Status</Th><Th align="right"></Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <Tr key={p.id}>
                    <Td className="font-mono text-[0.8rem] font-medium">{p.po_no}</Td>
                    <Td className="text-[0.85rem]">{(p.vendors as { name: string } | null)?.name}</Td>
                    <Td className="max-w-[260px] truncate text-[0.84rem]">{p.notes}</Td>
                    <Td className="font-mono text-[0.78rem] text-[var(--text-soft)]">
                      {(p.vehicles as { code: string } | null)?.code ?? "—"}
                    </Td>
                    <Td align="right" className="text-[0.82rem]">{shortDate(p.ordered_on)}</Td>
                    <Td align="right" className="text-[0.82rem]">
                      {p.received_on ? (
                        <span className="text-good-500 dark:text-good-300">{shortDate(p.received_on)}</span>
                      ) : shortDate(p.expected_on)}
                    </Td>
                    <Td align="right" className="font-medium">{money2(p.total)}</Td>
                    <Td><Badge tone={TONE[p.status] ?? "neutral"}>{p.status}</Badge></Td>
                    <Td align="right">
                      <RowMenu table="purchase_orders" id={p.id} subject={p.po_no}
                        voidLabel="Cancel order" fields={fields}
                        initial={{
                          po_no: p.po_no, vendor_id: p.vendor_id, status: p.status,
                          vehicle_id: p.vehicle_id ?? "", ordered_on: p.ordered_on,
                          expected_on: p.expected_on ?? "", received_on: p.received_on ?? "",
                          subtotal: p.subtotal, tax_amount: p.tax_amount, total: p.total,
                          notes: p.notes ?? "",
                        }} />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : <Empty title="No purchase orders" />}
        </Card>
      </Reveal>
    </div>
  );
}
