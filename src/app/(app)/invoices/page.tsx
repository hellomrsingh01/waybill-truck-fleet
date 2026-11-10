import { FileText, AlertCircle, CircleCheck, Clock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { ActionFormButton } from "@/components/ui/crud";
import { ExportButton } from "@/components/ui/toolbar";
import { paymentFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { today } from "@/lib/options";
import { money, money2, shortDate, num } from "@/lib/format";
import { canWriteBooks } from "@/lib/roles";
import { SendInvoiceButton } from "./send";

export const dynamic = "force-dynamic";

const BUCKETS = ["current", "1-30", "31-60", "61-90", "90+"] as const;

export default async function InvoicesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [{ data: aging }, { data: invoices }, { data: me }] = await Promise.all([
    supabase.from("receivables_aging").select("*").order("days_overdue", { ascending: false }),
    supabase.from("invoices").select("*, customers(name)").is("deleted_at", null)
      .order("issued_on", { ascending: false }).limit(80),
    user
      ? supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const canPay = canWriteBooks(me?.role);

  const open = (aging ?? []).filter((a) => Number(a.outstanding) > 0);
  const overdue = open.filter((a) => Number(a.days_overdue) > 0);
  const totalOpen = open.reduce((a, r) => a + Number(r.outstanding ?? 0), 0);
  const totalOverdue = overdue.reduce((a, r) => a + Number(r.outstanding ?? 0), 0);
  const billed = (invoices ?? []).reduce((a, i) => a + Number(i.total ?? 0), 0);
  const openInvoices = (invoices ?? []).filter(
    (i) => i.status !== "paid" && i.status !== "void",
  );
  const payFields = paymentFields(
    toOptions(openInvoices, (i) =>
      `${i.invoice_no} · ${(i.customers as { name: string } | null)?.name ?? ""} · ${money(Number(i.total) - Number(i.paid_amount))} due`),
  );
  const csv = (invoices ?? []).map((i) => ({
    invoice_no: i.invoice_no, customer: (i.customers as { name: string } | null)?.name ?? "",
    issued_on: i.issued_on, due_on: i.due_on, subtotal: i.subtotal,
    tax: i.tax_amount, total: i.total, paid: i.paid_amount, status: i.status,
  }));

  const byBucket = BUCKETS.map((b) => ({
    bucket: b,
    total: open.filter((a) => a.bucket === b).reduce((s, r) => s + Number(r.outstanding ?? 0), 0),
    count: open.filter((a) => a.bucket === b).length,
  }));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Cost & revenue"
        title="Invoices"
        subtitle="An invoice cannot be sent while any trip on it has no proof of delivery attached — which removes the commonest reason customers give for not paying."
        action={
          <>
            <ExportButton rows={csv} filename="invoices" />
            {canPay ? (
            <ActionFormButton table="payments" label="Record payment" size="md" variant="primary"
              title="Record a payment"
              description="Settling an invoice in a closed month is refused — post it to the current month instead."
              fields={payFields} defaults={{ received_on: today(), method: "bank" }} />
            ) : null}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Invoiced" value={billed} format="money" icon={<FileText className="size-4" />} />
        <StatTile label="Outstanding" value={totalOpen} format="money" tone={totalOpen ? "warn" : "good"} icon={<Clock className="size-4" />} delay={0.05} />
        <StatTile label="Overdue" value={totalOverdue} format="money" tone={totalOverdue ? "crit" : "good"} icon={<AlertCircle className="size-4" />} delay={0.1} />
        <StatTile label="Settled" value={(invoices ?? []).filter((i) => i.status === "paid").length} format="int" tone="good" icon={<CircleCheck className="size-4" />} delay={0.15} />
      </div>

      <Reveal delay={0.2}>
        <Card className="mt-4 overflow-hidden">
          <CardHeader title="Aging" subtitle="How long the money has been outstanding" />
          <div className="grid gap-px bg-[var(--line)] sm:grid-cols-5">
            {byBucket.map((b) => (
              <div key={b.bucket} className="bg-[var(--surface)] px-5 py-4">
                <p className="eyebrow">{b.bucket === "current" ? "Not yet due" : `${b.bucket} days`}</p>
                <p className={
                  b.bucket === "90+" && b.total > 0
                    ? "mt-1.5 font-display text-[1.45rem] font-bold leading-none tnum text-crit-500 dark:text-crit-300"
                    : "mt-1.5 font-display text-[1.45rem] font-bold leading-none tnum"
                }>
                  {money(b.total)}
                </p>
                <p className="mt-0.5 text-[0.72rem] text-[var(--text-faint)]">
                  {num(b.count)} invoice{b.count === 1 ? "" : "s"}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </Reveal>

      {overdue.length ? (
        <Reveal delay={0.26}>
          <Card className="mt-4 overflow-hidden">
            <CardHeader title="Overdue" subtitle="Chase these first" action={<Badge tone="crit">{overdue.length}</Badge>} />
            <Table>
              <thead>
                <tr><Th>Invoice</Th><Th>Customer</Th><Th align="right">Due</Th><Th align="right">Overdue by</Th><Th align="right">Total</Th><Th align="right">Outstanding</Th></tr>
              </thead>
              <tbody>
                {overdue.map((a) => (
                  <Tr key={a.id}>
                    <Td className="font-mono text-[0.8rem] font-medium">{a.invoice_no}</Td>
                    <Td className="text-[0.85rem]">{a.customer_name}</Td>
                    <Td align="right" className="text-[0.82rem]">{shortDate(a.due_on)}</Td>
                    <Td align="right"><Badge tone={Number(a.days_overdue) > 60 ? "crit" : "warn"}>{num(a.days_overdue)}d</Badge></Td>
                    <Td align="right">{money2(a.total)}</Td>
                    <Td align="right" className="font-medium text-crit-500 dark:text-crit-300">{money2(a.outstanding)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </Reveal>
      ) : null}

      <Reveal delay={0.32}>
        <Card className="mt-4 overflow-hidden">
          <CardHeader title="All invoices" />
          {invoices?.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Invoice</Th><Th>Customer</Th><Th align="right">Issued</Th><Th align="right">Due</Th>
                  <Th align="right">Net</Th><Th align="right">VAT</Th><Th align="right">Total</Th>
                  <Th align="right">Paid</Th><Th>Status</Th><Th align="right"></Th>
                </tr>
              </thead>
              <tbody>
                {invoices.slice(0, 50).map((i) => (
                  <Tr key={i.id}>
                    <Td className="font-mono text-[0.8rem] font-medium">{i.invoice_no}</Td>
                    <Td className="text-[0.85rem]">{(i.customers as { name: string } | null)?.name}</Td>
                    <Td align="right" className="text-[0.82rem]">{shortDate(i.issued_on)}</Td>
                    <Td align="right" className="text-[0.82rem]">{shortDate(i.due_on)}</Td>
                    <Td align="right">{money2(i.subtotal)}</Td>
                    <Td align="right" className="text-[var(--text-soft)]">{money2(i.tax_amount)}</Td>
                    <Td align="right" className="font-medium">{money2(i.total)}</Td>
                    <Td align="right">{money2(i.paid_amount)}</Td>
                    <Td>
                      <Badge tone={i.status === "paid" ? "good" : i.status === "part_paid" ? "warn" : i.status === "void" ? "crit" : "brand"}>
                        {i.status.replace("_", " ")}
                      </Badge>
                    </Td>
                    <Td align="right">
                      {i.status === "draft" ? <SendInvoiceButton id={i.id} /> : null}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : <Empty title="No invoices" />}
        </Card>
      </Reveal>
    </div>
  );
}
