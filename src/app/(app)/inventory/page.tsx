import { Package, PackageX, AlertTriangle, Tags, Banknote, Boxes } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { CreateButton, RowMenu } from "@/components/ui/crud";
import { FilterChips, SearchBox, SelectFilter } from "@/components/ui/toolbar";
import { partFields, without } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { canWriteOps, isMechanic } from "@/lib/roles";
import { PART_CATEGORIES, PART_STATUSES, PART_UNITS } from "@/lib/options";
import { daysAgo, fullDate, money, num } from "@/lib/format";

export const dynamic = "force-dynamic";

const CATEGORY = new Map(PART_CATEGORIES.map((o) => [o.value, o.label]));
const UNIT = new Map(PART_UNITS.map((o) => [o.value, o.label]));

type Stock = "out" | "below" | "in";

function stockOf(part: { quantity: number; reorder_level: number }): Stock {
  if (Number(part.quantity) <= 0) return "out";
  if (Number(part.quantity) <= Number(part.reorder_level)) return "below";
  return "in";
}

/** Above the reorder level, and either never used or not used in 90 days. */
function isSlow(part: { quantity: number; reorder_level: number; last_used_on: string | null }, cutoff: string) {
  return stockOf(part) === "in" && (!part.last_used_on || part.last_used_on < cutoff);
}

const STOCK_LABEL: Record<Stock, string> = {
  out: "Out of stock",
  below: "Below min",
  in: "In stock",
};

const STOCK_TONE: Record<Stock, "crit" | "warn" | "good"> = {
  out: "crit",
  below: "warn",
  in: "good",
};

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ stock?: string; q?: string; category?: string; supplier?: string; status?: string }>;
}) {
  const { stock = "all", q = "", category = "", supplier = "", status = "" } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  const mechanic = isMechanic(me?.role);
  const canWrite = canWriteOps(me?.role);
  const [{ data: parts }, { data: vendors }] = await Promise.all([
    supabase.from("parts").select("*, vendors(name)").is("deleted_at", null).order("sku"),
    supabase.from("vendors").select("id, code, name").is("deleted_at", null).order("name"),
  ]);

  const cutoff = daysAgo(90);
  const rows = parts ?? [];
  const active = rows.filter((p) => p.is_active);
  const withStock = rows.map((p) => ({ ...p, stock: stockOf(p), value: Number(p.quantity) * Number(p.unit_cost) }));

  const needle = q.trim().toLowerCase();
  const shown = withStock.filter((p) => {
    if (stock === "slow" ? !isSlow(p, cutoff) : stock !== "all" && p.stock !== stock) return false;
    if (category && p.category !== category) return false;
    if (supplier && p.vendor_id !== supplier) return false;
    if (status && p.stock !== status) return false;
    if (!needle) return true;
    return [p.sku, p.name, p.location, p.shelf].some((v) => String(v ?? "").toLowerCase().includes(needle));
  });

  const categories = new Set(active.map((p) => p.category));
  const stockValue = active.reduce((a, p) => a + Number(p.quantity) * Number(p.unit_cost), 0);
  const byCategory = [...categories].map((key) => {
    const items = active.filter((p) => p.category === key);
    const low = items.some((p) => stockOf(p) === "out" || stockOf(p) === "below");
    return {
      key,
      label: CATEGORY.get(key) ?? key,
      value: items.reduce((a, p) => a + Number(p.quantity) * Number(p.unit_cost), 0),
      low,
    };
  }).sort((a, b) => b.value - a.value);

  const fields = mechanic
    ? without(partFields(toOptions(vendors, (v) => `${v.code} · ${v.name}`)), ["unit_cost", "selling_price"])
    : partFields(toOptions(vendors, (v) => `${v.code} · ${v.name}`));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Workshop · Stockroom"
        title="Parts inventory"
        subtitle={`${active.length} ${active.length === 1 ? "SKU" : "SKUs"} across ${categories.size} ${categories.size === 1 ? "category" : "categories"}`}
        action={canWrite ? (
          <CreateButton
            table="parts"
            label="Add part"
            fields={fields}
            defaults={{
              category: "engine",
              unit: "piece",
              quantity: 0,
              reorder_level: 5,
              reorder_qty: 10,
              unit_cost: 0,
              selling_price: 0,
              is_active: true,
            }}
          />
        ) : undefined}
      />

      <div className={`grid grid-cols-2 gap-3 ${mechanic ? "lg:grid-cols-4" : "lg:grid-cols-3 xl:grid-cols-6"}`}>
        <StatTile label="Active SKUs" value={active.length} format="int" hint="tracked" icon={<Package className="size-4" />} />
        <StatTile label="Out of stock" value={active.filter((p) => Number(p.quantity) <= 0).length} format="int" hint="blocking work" tone="crit" icon={<PackageX className="size-4" />} delay={0.04} />
        <StatTile label="Below min" value={active.filter((p) => stockOf(p) === "below").length} format="int" hint="reorder soon" tone="warn" icon={<AlertTriangle className="size-4" />} delay={0.08} />
        <StatTile label="Categories" value={categories.size} format="int" hint="with active SKUs" icon={<Tags className="size-4" />} delay={0.12} />
        {mechanic ? null : (
        <StatTile label="Stock value" value={stockValue} format="money" hint="on hand at cost" icon={<Banknote className="size-4" />} delay={0.16} />
        )}
        {mechanic ? null : (
        <StatTile label="Used · MTD" value={0} format="money" hint="consumed this month" icon={<Boxes className="size-4" />} delay={0.2} />
        )}
      </div>

      {mechanic ? null : (
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader title="Stock value by category" subtitle="A mark on the left means something in that category is low or out" />
          {byCategory.length ? (
            <ul className="divide-y">
              {byCategory.map((c) => (
                <li key={c.key} className="relative flex items-center justify-between px-5 py-3">
                  {c.low ? <span className="absolute inset-y-2 left-0 w-1 rounded-r bg-crit-500" /> : null}
                  <span className="text-[0.85rem]">{c.label}</span>
                  <span className="tnum text-[0.85rem] font-medium">{money(c.value)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-[0.85rem] text-[var(--text-faint)]">No categories with active SKUs.</p>
          )}
        </Card>
        <Card>
          <CardHeader title="Top consumed parts" subtitle="This month, by quantity used times cost" />
          <p className="px-5 py-10 text-center text-[0.85rem] text-[var(--text-faint)]">No parts consumed this month.</p>
        </Card>
      </div>
      )}

      <Reveal delay={0.15}>
        <Card className="mt-4 overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
            <FilterChips
              param="stock"
              options={[
                { key: "all", label: "All" },
                { key: "in", label: "In stock" },
                { key: "slow", label: "Slow-moving" },
                { key: "below", label: "Below min" },
                { key: "out", label: "Out of stock" },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 px-5 py-3">
            <SearchBox placeholder="Search SKU, name, location…" />
            <SelectFilter param="category" allLabel="All categories" width="11rem" options={PART_CATEGORIES} />
            <SelectFilter param="supplier" allLabel="All suppliers" width="12rem" options={(vendors ?? []).map((v) => ({ value: v.id, label: v.name }))} />
            <SelectFilter param="status" allLabel="All status" width="9rem" options={PART_STATUSES} />
          </div>
          {shown.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>SKU · bin</Th>
                  <Th>Part · category</Th>
                  <Th align="right">Stock</Th>
                  <Th>Status</Th>
                  <Th>Supplier</Th>
                  {mechanic ? null : <Th align="right">Unit cost</Th>}
                  {mechanic ? null : <Th align="right">Value</Th>}
                  <Th align="right">Last used</Th>
                  {canWrite ? <Th align="right"></Th> : null}
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <Tr key={p.id}>
                    <Td>
                      <span className="block font-mono text-[0.8rem] font-medium">{p.sku}</span>
                      <span className="block text-[0.75rem] text-[var(--text-faint)]">{p.shelf || "—"}</span>
                    </Td>
                    <Td>
                      <span className="block text-[0.85rem] font-medium">{p.name}</span>
                      <span className="block text-[0.75rem] text-[var(--text-faint)]">{CATEGORY.get(p.category) ?? p.category}</span>
                    </Td>
                    <Td align="right">
                      <span className="block tnum font-medium">{num(p.quantity)}</span>
                      <span className="block text-[0.72rem] text-[var(--text-faint)]">min {num(p.reorder_level)} {UNIT.get(p.unit) ?? p.unit}</span>
                    </Td>
                    <Td>
                      {!p.is_active ? <Badge tone="neutral">Inactive</Badge> : <Badge tone={STOCK_TONE[p.stock]} dot={p.stock === "in"}>{STOCK_LABEL[p.stock]}</Badge>}
                    </Td>
                    <Td className="text-[0.82rem]">{(p.vendors as { name: string } | null)?.name ?? "—"}</Td>
                    {mechanic ? null : <Td align="right">{money(p.unit_cost)}</Td>}
                    {mechanic ? null : <Td align="right" className="font-medium">{money(p.value)}</Td>}
                    <Td align="right" className="text-[0.82rem]">{fullDate(p.last_used_on)}</Td>
                    {canWrite ? (
                    <Td align="right">
                      <RowMenu
                        table="parts"
                        id={p.id}
                        subject={p.name}
                        voidLabel="Void part"
                        fields={fields}
                        initial={{
                          sku: p.sku,
                          name: p.name,
                          category: p.category,
                          unit: p.unit,
                          description: p.description ?? "",
                          compatible_makes: p.compatible_makes ?? "",
                          compatible_models: p.compatible_models ?? "",
                          quantity: p.quantity,
                          reorder_level: p.reorder_level,
                          reorder_qty: p.reorder_qty,
                          unit_cost: p.unit_cost,
                          selling_price: p.selling_price,
                          vendor_id: p.vendor_id ?? "",
                          supplier_sku: p.supplier_sku ?? "",
                          supplier_contact: p.supplier_contact ?? "",
                          location: p.location ?? "",
                          shelf: p.shelf ?? "",
                          is_active: p.is_active,
                          notes: p.notes ?? "",
                        }}
                      />
                    </Td>
                    ) : null}
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <Empty
              icon={<Package className="size-6" />}
              title="No parts found"
              hint={needle || stock !== "all" || category || supplier || status ? "Nothing matches that search or filter." : "Add the first part and it stays in the stockroom."}
            />
          )}
        </Card>
      </Reveal>
    </div>
  );
}
