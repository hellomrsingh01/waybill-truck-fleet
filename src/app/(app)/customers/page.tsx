import { Building2, TrendingUp, Clock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, PageHeader, Empty } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { CreateButton, RowMenu } from "@/components/ui/crud";
import { customerFields, rateCardFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { today } from "@/lib/options";
import { money, num, pct } from "@/lib/format";
import { canWriteOps } from "@/lib/roles";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  const canWrite = canWriteOps(me?.role);
  const [{ data: pnl }, { data: customers }, { data: rates }] = await Promise.all([
    supabase.from("customer_pnl").select("*").order("margin", { ascending: false }),
    supabase.from("customers").select("*").is("deleted_at", null),
    supabase.from("rate_cards").select("*, customers(name)").eq("is_active", true).is("deleted_at", null),
  ]);

  const cmap = new Map((customers ?? []).map((c) => [c.id, c]));
  const customerOpts = toOptions(customers, (c) => `${c.code} · ${c.name}`);
  const fields = customerFields();
  const rateFields = rateCardFields(customerOpts);
  const rows = pnl ?? [];
  const totalRev = rows.reduce((a, r) => a + Number(r.revenue ?? 0), 0);
  const totalOut = rows.reduce((a, r) => a + Number(r.outstanding ?? 0), 0);

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Operations"
        title="Customers"
        subtitle="Which accounts actually make money, and what each has agreed to pay per route."
        action={canWrite ? <CreateButton table="customers" label="Add customer" fields={fields}
          description="Free waiting hours and the detention rate here drive the charge added to their invoices automatically."
          defaults={{ payment_terms_days: 30, free_hours: 2, is_active: true }} /> : undefined}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Active accounts" value={rows.length} format="int" icon={<Building2 className="size-4" />} />
        <StatTile label="Revenue" value={totalRev} format="money" icon={<TrendingUp className="size-4" />} delay={0.05} />
        <StatTile label="Owed to us" value={totalOut} format="money" tone={totalOut > 0 ? "warn" : "good"} delay={0.1} />
        <StatTile label="Rate cards on file" value={(rates ?? []).length} format="int" icon={<Clock className="size-4" />} delay={0.15} />
      </div>

      <Reveal delay={0.2}>
        <Card className="mt-4 overflow-hidden">
          <CardHeader title="Profitability by account" subtitle="Ranked by contribution, not by revenue" />
          <Table>
            <thead>
              <tr>
                <Th>Customer</Th><Th align="right">Trips</Th><Th align="right">Revenue</Th>
                <Th align="right">Margin</Th><Th align="right">Margin %</Th>
                <Th align="right">Outstanding</Th><Th align="right">Terms</Th><Th>Detention</Th>
                {canWrite ? <Th align="right"></Th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const src = cmap.get(c.id!);
                const m = Number(c.margin ?? 0);
                const mp = Number(c.margin_pct ?? 0);
                return (
                  <Tr key={c.id}>
                    <Td>
                      <span className="block text-[0.88rem] font-medium">{c.name}</span>
                      <span className="block font-mono text-[0.72rem] text-[var(--text-faint)]">{c.code}</span>
                    </Td>
                    <Td align="right">{num(c.trip_count)}</Td>
                    <Td align="right">{money(c.revenue)}</Td>
                    <Td align="right" className={m >= 0 ? "font-medium text-good-500 dark:text-good-300" : "font-medium text-crit-500 dark:text-crit-300"}>
                      {money(m)}
                    </Td>
                    <Td align="right">
                      {c.margin_pct !== null ? (
                        <Badge tone={mp >= 25 ? "good" : mp >= 10 ? "warn" : "crit"}>{pct(mp)}</Badge>
                      ) : "—"}
                    </Td>
                    <Td align="right" className={Number(c.outstanding) > 0 ? "font-medium text-warn-600 dark:text-warn-300" : ""}>
                      {money(c.outstanding)}
                    </Td>
                    <Td align="right">{src?.payment_terms_days}d</Td>
                    <Td className="text-[0.8rem] text-[var(--text-soft)]">
                      {src?.free_hours}h free · {money(src?.detention_rate)}/h
                    </Td>
                    {canWrite ? (
                    <Td align="right">
                      {src ? (
                        <RowMenu table="customers" id={src.id} subject={src.name}
                          voidLabel="Close account" fields={fields}
                          initial={{
                            code: src.code, name: src.name, legal_name: src.legal_name ?? "",
                            tax_number: src.tax_number ?? "", phone: src.phone ?? "",
                            email: src.email ?? "", address: src.address ?? "",
                            payment_terms_days: src.payment_terms_days,
                            credit_limit: src.credit_limit ?? "", free_hours: src.free_hours ?? "",
                            detention_rate: src.detention_rate, is_active: src.is_active,
                            notes: src.notes ?? "",
                          }} />
                      ) : null}
                    </Td>
                    ) : null}
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      </Reveal>

      <Reveal delay={0.26}>
        <Card className="mt-4 overflow-hidden">
          <CardHeader
            title="Rate cards"
            subtitle="The agreed price per route. A trip billed below this is flagged before the invoice goes out."
            action={canWrite ? <CreateButton table="rate_cards" label="Add rate" size="sm" fields={rateFields}
              title="Add a rate card"
              defaults={{ basis: "per_trip", is_active: true, effective_from: today() }} /> : undefined}
          />
          {rates?.length ? (
            <Table>
              <thead>
                <tr><Th>Customer</Th><Th>Route</Th><Th>Basis</Th><Th align="right">Rate</Th><Th align="right">Minimum</Th>{canWrite ? <Th align="right"></Th> : null}</tr>
              </thead>
              <tbody>
                {rates.map((r) => (
                  <Tr key={r.id}>
                    <Td className="text-[0.85rem]">{(r.customers as { name: string } | null)?.name}</Td>
                    <Td className="text-[0.85rem]">
                      {r.origin} <span className="text-[var(--text-faint)]">→</span> {r.destination}
                    </Td>
                    <Td><Badge tone="neutral">{r.basis.replace("_", " ")}</Badge></Td>
                    <Td align="right" className="font-medium">{money(r.rate)}</Td>
                    <Td align="right">{money(r.min_charge)}</Td>
                    {canWrite ? (
                    <Td align="right">
                      <RowMenu table="rate_cards" id={r.id}
                        subject={`${r.origin} → ${r.destination}`} fields={rateFields}
                        voidLabel="Withdraw rate"
                        initial={{ customer_id: r.customer_id, origin: r.origin,
                          destination: r.destination, basis: r.basis, rate: r.rate,
                          min_charge: r.min_charge ?? "", effective_from: r.effective_from,
                          effective_to: r.effective_to ?? "", is_active: r.is_active }} />
                    </Td>
                    ) : null}
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : <Empty title="No rate cards" />}
        </Card>
      </Reveal>
    </div>
  );
}
