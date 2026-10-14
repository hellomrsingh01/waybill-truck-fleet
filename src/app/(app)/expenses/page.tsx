import { Receipt, AlertTriangle, CircleCheck, FileWarning } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { CreateButton, RowMenu } from "@/components/ui/crud";
import { ExportButton } from "@/components/ui/toolbar";
import { expenseFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { today } from "@/lib/options";
import { money, money2, shortDate } from "@/lib/format";
import { ApproveExpense } from "./approve";

export const dynamic = "force-dynamic";

export default async function ExpensesPage() {
  const supabase = await createClient();

  const [
    { data: all }, { data: tenant }, { data: categories },
    { data: trips }, { data: vehicles }, { data: drivers }, { data: vendors },
  ] = await Promise.all([
    supabase
      .from("expenses")
      .select("*, expense_categories(label), drivers(full_name, code), vehicles(code), trips(trip_no)")
      .is("deleted_at", null)
      .order("spent_on", { ascending: false })
      .limit(150),
    supabase.from("tenants").select("receipt_threshold").single(),
    supabase.from("expense_categories").select("id, code, label").order("sort_order"),
    supabase.from("trips").select("id, trip_no, origin, destination").is("deleted_at", null)
      .order("planned_for", { ascending: false }).limit(80),
    supabase.from("vehicles").select("id, code, plate").is("deleted_at", null).order("code"),
    supabase.from("drivers").select("id, code, full_name").is("deleted_at", null).order("code"),
    supabase.from("vendors").select("id, code, name").is("deleted_at", null).order("name"),
  ]);

  const rows = all ?? [];
  const threshold = Number(tenant?.receipt_threshold ?? 100);
  const pending = rows.filter((e) => e.status === "submitted");
  const approved = rows.filter((e) => e.status === "approved");
  const unreceipted = rows.filter(
    (e) => !e.receipt_path && Number(e.amount) > threshold,
  );

  const sum = (xs: typeof rows) => xs.reduce((a, e) => a + Number(e.base_amount ?? 0), 0);

  const fields = expenseFields(
    toOptions(categories, (c) => c.label),
    toOptions(trips, (t) => `${t.trip_no} · ${t.origin} → ${t.destination}`),
    toOptions(vehicles, (v) => `${v.code} · ${v.plate}`),
    toOptions(drivers, (d) => `${d.code} · ${d.full_name}`),
    toOptions(vendors, (v) => `${v.code} · ${v.name}`),
  );
  const csv = rows.map((e) => ({
    date: e.spent_on, description: e.description,
    category: (e.expense_categories as { label: string } | null)?.label ?? "",
    trip: (e.trips as { trip_no: string } | null)?.trip_no ?? "",
    method: e.method, status: e.status, amount: e.amount,
    receipt: e.receipt_path ? "yes" : "no",
  }));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Cost & revenue"
        title="Expenses"
        subtitle={`Anything over ${money(threshold)} needs a photographed receipt before it can be approved — enforced in the database, so it holds no matter how the row is written.`}
        action={
          <>
            <ExportButton rows={csv} filename="expenses" />
            <CreateButton table="expenses" label="Add expense" fields={fields}
              description="It counts towards profit only once approved."
              defaults={{ spent_on: today(), method: "cash_float" }} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Approved spend" value={sum(approved)} format="money" icon={<CircleCheck className="size-4" />} />
        <StatTile label="Awaiting approval" value={sum(pending)} format="money" tone="warn" icon={<Receipt className="size-4" />} delay={0.05} />
        <StatTile label="Items awaiting approval" value={pending.length} format="int" tone="warn" delay={0.1} />
        <StatTile label="Over threshold, no receipt" value={sum(unreceipted)} format="money" tone="crit" icon={<FileWarning className="size-4" />} delay={0.15} />
      </div>

      {pending.length ? (
        <Reveal delay={0.2}>
          <Card className="mt-4 overflow-hidden">
            <CardHeader
              title="Waiting on a decision"
              subtitle="Nothing here counts towards profit until it is approved"
              action={<Badge tone="warn">{pending.length}</Badge>}
            />
            <Table>
              <thead>
                <tr>
                  <Th>Date</Th><Th>Description</Th><Th>Against</Th><Th>Submitted by</Th>
                  <Th>Receipt</Th><Th align="right">Amount</Th><Th align="right"></Th>
                </tr>
              </thead>
              <tbody>
                {pending.map((e) => {
                  const needsReceipt = !e.receipt_path && Number(e.amount) > threshold;
                  return (
                    <Tr key={e.id}>
                      <Td className="whitespace-nowrap text-[0.82rem]">{shortDate(e.spent_on)}</Td>
                      <Td className="text-[0.86rem]">
                        {e.description}
                        <span className="block text-[0.72rem] text-[var(--text-faint)]">
                          {(e.expense_categories as { label: string } | null)?.label}
                        </span>
                      </Td>
                      <Td className="text-[0.8rem] text-[var(--text-soft)]">
                        {(e.trips as { trip_no: string } | null)?.trip_no ??
                          (e.vehicles as { code: string } | null)?.code ??
                          "Overhead"}
                      </Td>
                      <Td className="text-[0.8rem]">
                        {(e.drivers as { full_name: string } | null)?.full_name ?? "Office"}
                      </Td>
                      <Td>
                        {e.receipt_path ? (
                          <Badge tone="good">Attached</Badge>
                        ) : needsReceipt ? (
                          <Badge tone="crit"><AlertTriangle className="size-3" /> Required</Badge>
                        ) : (
                          <Badge tone="neutral">Not required</Badge>
                        )}
                      </Td>
                      <Td align="right" className="font-medium">{money2(e.amount)}</Td>
                      <Td align="right"><ApproveExpense id={e.id} /></Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
            {unreceipted.length ? (
              <p className="border-t px-5 py-3 text-[0.82rem] text-[var(--text-soft)]">
                Try approving one marked <span className="font-medium">Required</span> — the
                database will refuse it. That rule is why an unreceipted cash item cannot quietly
                become an approved cost.
              </p>
            ) : null}
          </Card>
        </Reveal>
      ) : null}

      <Reveal delay={0.26}>
        <Card className="mt-4 overflow-hidden">
          <CardHeader title="All expenses" subtitle="Most recent first" />
          {rows.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Date</Th><Th>Description</Th><Th>Category</Th><Th>Against</Th>
                  <Th>Method</Th><Th>Status</Th><Th align="right">Amount</Th><Th align="right"></Th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 60).map((e) => (
                  <Tr key={e.id}>
                    <Td className="whitespace-nowrap text-[0.82rem]">{shortDate(e.spent_on)}</Td>
                    <Td className="max-w-[280px] truncate text-[0.85rem]">{e.description}</Td>
                    <Td className="text-[0.8rem] text-[var(--text-soft)]">
                      {(e.expense_categories as { label: string } | null)?.label ?? "—"}
                    </Td>
                    <Td className="text-[0.8rem] text-[var(--text-soft)]">
                      {(e.trips as { trip_no: string } | null)?.trip_no ??
                        (e.vehicles as { code: string } | null)?.code ?? "Overhead"}
                    </Td>
                    <Td className="text-[0.78rem] capitalize text-[var(--text-soft)]">
                      {e.method.replace("_", " ")}
                    </Td>
                    <Td>
                      <Badge tone={e.status === "approved" ? "good" : e.status === "submitted" ? "warn" : e.status === "rejected" ? "crit" : "neutral"}>
                        {e.status}
                      </Badge>
                    </Td>
                    <Td align="right" className="font-medium">{money2(e.amount)}</Td>
                    <Td align="right">
                      <RowMenu table="expenses" id={e.id} subject={e.description} fields={fields}
                        voidLabel="Void expense"
                        initial={{
                          category_id: e.category_id ?? "", trip_id: e.trip_id ?? "",
                          vehicle_id: e.vehicle_id ?? "", driver_id: e.driver_id ?? "",
                          vendor_id: e.vendor_id ?? "", spent_on: e.spent_on,
                          description: e.description, amount: e.amount, method: e.method,
                          receipt_path: e.receipt_path ?? "",
                        }} />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : <Empty title="No expenses recorded" />}
        </Card>
      </Reveal>
    </div>
  );
}
