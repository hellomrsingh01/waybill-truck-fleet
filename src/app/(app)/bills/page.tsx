import { FileInput, Wallet, ClockAlert, CircleCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { CreateButton, RowMenu, ActionFormButton } from "@/components/ui/crud";
import { FilterChips, SearchBox, ExportButton } from "@/components/ui/toolbar";
import { billFields, billPaymentFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { today } from "@/lib/options";
import { money, money2, shortDate } from "@/lib/format";
import { canWriteBooks } from "@/lib/roles";
import { ApproveBill } from "./approve";

export const dynamic = "force-dynamic";

const PAY_TONE: Record<string, "good" | "warn" | "crit"> = {
  paid: "good", partial: "warn", unpaid: "crit",
};
const APPROVAL_TONE: Record<string, "good" | "warn" | "crit" | "neutral"> = {
  approved: "good", pending: "warn", rejected: "crit", draft: "neutral",
};

export default async function BillsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const { view = "all", q } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [{ data: bills }, { data: vendors }, { data: vehicles }, { data: trips }, { data: me }] =
    await Promise.all([
      supabase.from("supplier_bills")
        .select("*, vendors(name, code), vehicles(code, plate)")
        .is("deleted_at", null).order("bill_date", { ascending: false }),
      supabase.from("vendors").select("id, code, name").is("deleted_at", null).order("name"),
      supabase.from("vehicles").select("id, code, plate").is("deleted_at", null).order("code"),
      supabase.from("trips").select("id, trip_no, origin, destination").is("deleted_at", null)
        .order("planned_for", { ascending: false }).limit(60),
      user
        ? supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
  const canPay = canWriteBooks(me?.role);

  const all = bills ?? [];
  const counts = {
    all: all.length,
    pending: all.filter((b) => b.status === "pending").length,
    unpaid: all.filter((b) => b.payment_status !== "paid" && b.status === "approved").length,
  };

  let rows = all;
  if (view === "pending") rows = all.filter((b) => b.status === "pending");
  else if (view === "unpaid") rows = all.filter((b) => b.payment_status !== "paid" && b.status === "approved");
  if (q) {
    const needle = q.toLowerCase();
    rows = rows.filter((b) =>
      [b.bill_no, b.vendor_ref, b.description, (b.vendors as { name: string } | null)?.name]
        .some((x) => String(x ?? "").toLowerCase().includes(needle)));
  }

  const unpaidTotal = all
    .filter((b) => b.status === "approved")
    .reduce((a, b) => a + (Number(b.total) - Number(b.paid_amount)), 0);
  const recoverable = all
    .filter((b) => b.status === "approved")
    .reduce((a, b) => a + Number(b.tax_amount ?? 0), 0);

  const vendorOpts = toOptions(vendors, (v) => `${v.code} · ${v.name}`);
  const fields = billFields(
    vendorOpts,
    toOptions(vehicles, (v) => `${v.code} · ${v.plate}`),
    toOptions(trips, (t) => `${t.trip_no} · ${t.origin} → ${t.destination}`),
  );
  const payFields = billPaymentFields(
    toOptions(
      all.filter((b) => b.payment_status !== "paid" && b.status === "approved"),
      (b) => `${b.bill_no} · ${(b.vendors as { name: string } | null)?.name ?? ""} · ${money(Number(b.total) - Number(b.paid_amount))} due`,
    ),
  );
  const csv = rows.map((b) => ({
    bill_no: b.bill_no, supplier: (b.vendors as { name: string } | null)?.name ?? "",
    bill_date: b.bill_date, due_date: b.due_date, net: b.subtotal, tax: b.tax_amount,
    total: b.total, paid: b.paid_amount, approval: b.status, payment: b.payment_status,
  }));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Finance &amp; accounting"
        title="Supplier bills"
        subtitle="What the fleet owes, and the recoverable tax that comes with it. A bill posts to the ledger the moment it is approved — and a bill dated inside a closed month is refused."
        action={
          <>
            <ExportButton rows={csv} filename="supplier-bills" />
            {canPay ? (
            <ActionFormButton table="bill_payments" label="Pay a bill" size="md"
              title="Record a payment to a supplier" fields={payFields}
              defaults={{ paid_on: today(), method: "bank" }} />
            ) : null}
            <CreateButton table="supplier_bills" label="New bill" fields={fields}
              defaults={{ bill_date: today(), status: "pending", tax_rate: 5 }} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Bills on file" value={all.length} format="int" icon={<FileInput className="size-4" />} />
        <StatTile label="Owed to suppliers" value={unpaidTotal} format="money" tone={unpaidTotal ? "warn" : "good"} icon={<Wallet className="size-4" />} delay={0.05} />
        <StatTile label="Awaiting approval" value={counts.pending} format="int" tone={counts.pending ? "warn" : "good"} icon={<ClockAlert className="size-4" />} delay={0.1} />
        <StatTile label="Recoverable tax" value={recoverable} format="money" icon={<CircleCheck className="size-4" />} delay={0.15} hint="Claimed on the VAT return" />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <FilterChips options={[
          { key: "all", label: "All", count: counts.all },
          { key: "pending", label: "Awaiting approval", count: counts.pending },
          { key: "unpaid", label: "Unpaid", count: counts.unpaid },
        ]} />
        <SearchBox placeholder="Search bills…" />
      </div>

      <Reveal delay={0.2}>
        <Card className="mt-3 overflow-hidden">
          {rows.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Bill</Th><Th>Supplier</Th><Th>Description</Th><Th>Vehicle</Th>
                  <Th align="right">Date</Th><Th align="right">Due</Th>
                  <Th align="right">Net</Th><Th align="right">Tax</Th><Th align="right">Total</Th>
                  <Th>Payment</Th><Th>Approval</Th><Th align="right"></Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((b) => (
                  <Tr key={b.id}>
                    <Td className="font-mono text-[0.8rem] font-medium">{b.bill_no}
                      <span className="block text-[0.7rem] text-[var(--text-faint)]">{b.vendor_ref}</span>
                    </Td>
                    <Td className="text-[0.85rem]">{(b.vendors as { name: string } | null)?.name}</Td>
                    <Td className="max-w-[240px] truncate text-[0.84rem]">{b.description}</Td>
                    <Td className="font-mono text-[0.78rem] text-[var(--text-soft)]">
                      {(b.vehicles as { code: string } | null)?.code ?? "—"}
                    </Td>
                    <Td align="right" className="text-[0.82rem]">{shortDate(b.bill_date)}</Td>
                    <Td align="right" className="text-[0.82rem]">{shortDate(b.due_date)}</Td>
                    <Td align="right">{money2(b.subtotal)}</Td>
                    <Td align="right" className="text-[var(--text-soft)]">{money2(b.tax_amount)}</Td>
                    <Td align="right" className="font-medium">{money2(b.total)}</Td>
                    <Td>
                      <Badge tone={PAY_TONE[b.payment_status] ?? "neutral"}>{b.payment_status}</Badge>
                      {Number(b.paid_amount) > 0 && b.payment_status === "partial" ? (
                        <span className="block text-[0.7rem] text-[var(--text-faint)]">
                          {money(b.paid_amount)} paid
                        </span>
                      ) : null}
                    </Td>
                    <Td><Badge tone={APPROVAL_TONE[b.status] ?? "neutral"}>{b.status}</Badge></Td>
                    <Td align="right">
                      {b.status === "pending" ? (
                        <ApproveBill id={b.id} />
                      ) : (
                        <RowMenu table="supplier_bills" id={b.id} subject={b.bill_no}
                          voidLabel="Void bill" fields={fields}
                          initial={{
                            bill_no: b.bill_no, vendor_id: b.vendor_id,
                            vendor_ref: b.vendor_ref ?? "", status: b.status,
                            bill_date: b.bill_date, due_date: b.due_date,
                            description: b.description ?? "", subtotal: b.subtotal,
                            tax_rate: b.tax_rate, tax_amount: b.tax_amount, total: b.total,
                            vehicle_id: b.vehicle_id ?? "", trip_id: b.trip_id ?? "",
                            file_path: b.file_path ?? "",
                          }} />
                      )}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : <Empty title="No bills match" hint="Record what suppliers have invoiced you." />}
        </Card>
      </Reveal>
    </div>
  );
}
