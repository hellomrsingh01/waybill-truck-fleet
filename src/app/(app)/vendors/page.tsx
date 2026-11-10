import { Store, Truck, Wrench, HandCoins } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { CreateButton, RowMenu } from "@/components/ui/crud";
import { FilterChips, SearchBox, ExportButton } from "@/components/ui/toolbar";
import { vendorFields } from "@/lib/forms";
import { money, num } from "@/lib/format";
import { canWriteOps } from "@/lib/roles";

export const dynamic = "force-dynamic";

export default async function VendorsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const { view = "all", q } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  const canWrite = canWriteOps(me?.role);

  const [{ data: vendors }, { data: spend }] = await Promise.all([
    supabase.from("vendors").select("*").is("deleted_at", null).order("name"),
    supabase.from("expenses").select("vendor_id, base_amount, status").is("deleted_at", null),
  ]);

  const byVendor = new Map<string, number>();
  (spend ?? []).forEach((e) => {
    if (e.vendor_id && e.status === "approved")
      byVendor.set(e.vendor_id, (byVendor.get(e.vendor_id) ?? 0) + Number(e.base_amount ?? 0));
  });

  const all = vendors ?? [];
  const counts = {
    all: all.length,
    carriers: all.filter((v) => v.is_carrier).length,
    workshops: all.filter((v) => ["workshop", "tyres", "parts"].includes(v.category)).length,
  };

  let rows = all;
  if (view === "carriers") rows = all.filter((v) => v.is_carrier);
  else if (view === "workshops") rows = all.filter((v) => ["workshop", "tyres", "parts"].includes(v.category));
  if (q) {
    const needle = q.toLowerCase();
    rows = rows.filter((v) =>
      [v.name, v.code, v.category, v.contact_name, v.phone]
        .some((x) => String(x ?? "").toLowerCase().includes(needle)));
  }

  const fields = vendorFields();
  const totalSpend = [...byVendor.values()].reduce((a, b) => a + b, 0);
  const csv = rows.map((v) => ({
    code: v.code, name: v.name, category: v.category, contact: v.contact_name,
    phone: v.phone, terms_days: v.payment_terms_days, spend: byVendor.get(v.id) ?? 0,
  }));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Cost & revenue"
        title="Suppliers"
        subtitle="Workshops, tyre and parts dealers, fuel accounts, visa agents — and the subcontract carriers whose trucks you hire when your own are committed."
        action={
          <>
            <ExportButton rows={csv} filename="suppliers" />
            {canWrite ? (
            <CreateButton table="vendors" label="Add supplier" fields={fields}
              defaults={{ category: "general", payment_terms_days: 30, is_carrier: false }} />
            ) : null}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Suppliers" value={all.length} format="int" icon={<Store className="size-4" />} />
        <StatTile label="Subcontract carriers" value={counts.carriers} format="int" tone="brand" icon={<Truck className="size-4" />} delay={0.05} />
        <StatTile label="Workshops & parts" value={counts.workshops} format="int" icon={<Wrench className="size-4" />} delay={0.1} />
        <StatTile label="Approved spend" value={totalSpend} format="money" icon={<HandCoins className="size-4" />} delay={0.15} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <FilterChips options={[
          { key: "all", label: "All", count: counts.all },
          { key: "carriers", label: "Carriers", count: counts.carriers },
          { key: "workshops", label: "Workshops & parts", count: counts.workshops },
        ]} />
        <SearchBox placeholder="Search suppliers…" />
      </div>

      <Reveal delay={0.2}>
        <Card className="mt-3 overflow-hidden">
          {rows.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Supplier</Th><Th>Category</Th><Th>Contact</Th><Th>Phone</Th>
                  <Th align="right">Terms</Th><Th align="right">Spend to date</Th>
                  {canWrite ? <Th align="right"></Th> : null}
                </tr>
              </thead>
              <tbody>
                {rows.map((v) => (
                  <Tr key={v.id}>
                    <Td>
                      <span className="block text-[0.88rem] font-medium">{v.name}</span>
                      <span className="block font-mono text-[0.72rem] text-[var(--text-faint)]">{v.code}</span>
                    </Td>
                    <Td>
                      <Badge tone={v.is_carrier ? "brand" : "neutral"}>
                        {v.is_carrier ? "Carrier" : v.category}
                      </Badge>
                    </Td>
                    <Td className="text-[0.84rem]">{v.contact_name ?? "—"}</Td>
                    <Td className="text-[0.82rem] text-[var(--text-soft)]">{v.phone ?? "—"}</Td>
                    <Td align="right">{num(v.payment_terms_days)}d</Td>
                    <Td align="right" className="font-medium">{money(byVendor.get(v.id) ?? 0)}</Td>
                    {canWrite ? (
                    <Td align="right">
                      <RowMenu table="vendors" id={v.id} subject={v.name} fields={fields}
                        voidLabel="Remove supplier"
                        initial={{
                          code: v.code, name: v.name, category: v.category,
                          is_carrier: v.is_carrier, contact_name: v.contact_name ?? "",
                          phone: v.phone ?? "", email: v.email ?? "",
                          tax_number: v.tax_number ?? "",
                          payment_terms_days: v.payment_terms_days, notes: v.notes ?? "",
                        }} />
                    </Td>
                    ) : null}
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : <Empty title="No suppliers yet" hint="Add the workshops and carriers you actually use." />}
        </Card>
      </Reveal>
    </div>
  );
}
