import Link from "next/link";
import { BookOpen, Scale, TrendingUp, TrendingDown, ArrowUpRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { CreateButton, RowMenu } from "@/components/ui/crud";
import { accountFields } from "@/lib/forms";
import { money, pct, isoDate } from "@/lib/format";

export const dynamic = "force-dynamic";

const TYPE_TONE: Record<string, "brand" | "warn" | "good" | "crit" | "neutral"> = {
  asset: "brand", liability: "warn", equity: "neutral", income: "good", expense: "crit",
};

const GROUPS = [
  { type: "asset", label: "Assets" },
  { type: "liability", label: "Liabilities" },
  { type: "equity", label: "Equity" },
  { type: "income", label: "Income" },
  { type: "expense", label: "Expenses" },
] as const;

export default async function AccountingPage() {
  const supabase = await createClient();
  const [{ data: accounts }, { data: tb }, { data: tenant }] = await Promise.all([
    supabase.from("accounts").select("*").is("deleted_at", null).order("code"),
    supabase.rpc("trial_balance", { p_as_of: isoDate() }),
    supabase.from("tenants").select("tax_label, tax_rate, base_currency, tax_number").single(),
  ]);

  const rows = accounts ?? [];
  const balances = new Map((tb ?? []).map((r) => [r.code, Number(r.balance ?? 0)]));
  const fields = accountFields();

  const totalDebit = (tb ?? []).reduce((a, r) => a + Number(r.debit ?? 0), 0);
  const totalCredit = (tb ?? []).reduce((a, r) => a + Number(r.credit ?? 0), 0);
  const income = (tb ?? []).filter((r) => r.type === "income").reduce((a, r) => a + Number(r.balance ?? 0), 0);
  const expense = (tb ?? []).filter((r) => r.type === "expense").reduce((a, r) => a + Number(r.balance ?? 0), 0);

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHeader
        eyebrow="Finance &amp; accounting"
        title="Chart of accounts"
        subtitle="Every invoice, bill, payment, expense and fuel fill posts itself to these accounts. Nothing on this page is typed by hand, which is why the trial balance can be trusted."
        action={
          <>
            <Link
              href="/financial-reports"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-[var(--surface)] px-3 text-[0.85rem] font-medium transition-colors hover:bg-[var(--surface-sunk)]"
            >
              Reports <ArrowUpRight className="size-3.5" />
            </Link>
            <CreateButton table="accounts" label="Add account" fields={fields}
              defaults={{ type: "expense", side: "debit", is_active: true, is_header: false }} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Accounts in use" value={(tb ?? []).length} format="int" hint={`${rows.length} defined`} icon={<BookOpen className="size-4" />} />
        <StatTile label="Total debits" value={totalDebit} format="money" icon={<Scale className="size-4" />} delay={0.05} />
        <StatTile
          label="Total credits" value={totalCredit} format="money" delay={0.1}
          hint={
            Math.round(totalDebit - totalCredit) === 0
              ? <span className="text-good-500 dark:text-good-300">In balance</span>
              : <span className="text-crit-500 dark:text-crit-300">Out by {money(totalDebit - totalCredit)}</span>
          }
        />
        <StatTile
          label="Profit to date" value={income - expense} format="money"
          tone={income - expense >= 0 ? "good" : "crit"}
          icon={income - expense >= 0 ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
          hint={income ? `${pct(((income - expense) / income) * 100)} of income` : undefined}
          delay={0.15}
        />
      </div>

      <div className="mt-4 flex flex-col gap-4">
        {GROUPS.map((g, gi) => {
          const group = rows.filter((a) => a.type === g.type);
          if (!group.length) return null;
          const subtotal = group.reduce((a, acc) => a + (balances.get(acc.code) ?? 0), 0);
          return (
            <Reveal key={g.type} delay={0.2 + gi * 0.05}>
              <Card className="overflow-hidden">
                <CardHeader
                  title={g.label}
                  subtitle={`${group.filter((a) => !a.is_header).length} postable accounts`}
                  action={
                    <span className="tnum text-[0.95rem] font-semibold">{money(subtotal)}</span>
                  }
                />
                <Table>
                  <thead>
                    <tr>
                      <Th>Code</Th><Th>Account</Th><Th>Normal side</Th>
                      <Th align="right">Balance</Th><Th align="right"></Th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.map((a) => {
                      const bal = balances.get(a.code) ?? 0;
                      return (
                        <Tr key={a.id} className={a.is_header ? "bg-[var(--surface-sunk)]" : ""}>
                          <Td className="font-mono text-[0.8rem]">{a.code}</Td>
                          <Td className={a.is_header ? "font-display font-semibold" : "text-[0.88rem]"}>
                            {a.parent_code && !a.is_header ? (
                              <span className="mr-1.5 text-[var(--text-faint)]">└</span>
                            ) : null}
                            {a.name}
                            {a.is_system ? (
                              <span className="ml-2 text-[0.68rem] uppercase tracking-wider text-[var(--text-faint)]">
                                system
                              </span>
                            ) : null}
                          </Td>
                          <Td>
                            {a.is_header ? (
                              <span className="text-[var(--text-faint)]">—</span>
                            ) : (
                              <Badge tone={TYPE_TONE[a.type] ?? "neutral"}>{a.side}</Badge>
                            )}
                          </Td>
                          <Td align="right" className={bal ? "font-medium" : "text-[var(--text-faint)]"}>
                            {bal ? money(bal) : "—"}
                          </Td>
                          <Td align="right">
                            <RowMenu table="accounts" id={a.id} subject={`${a.code} ${a.name}`}
                              voidLabel="Retire account" fields={fields} canVoid={!a.is_system}
                              initial={{
                                code: a.code, name: a.name, type: a.type, side: a.side,
                                parent_code: a.parent_code ?? "", vat_rate: a.vat_rate ?? "",
                                is_header: a.is_header, is_active: a.is_active,
                                description: a.description ?? "",
                              }} />
                          </Td>
                        </Tr>
                      );
                    })}
                  </tbody>
                </Table>
              </Card>
            </Reveal>
          );
        })}
      </div>

      <Reveal delay={0.5}>
        <Card className="mt-4">
          <CardHeader title="Tax configuration" subtitle="Applied to every invoice and bill" />
          <dl className="grid gap-px bg-[var(--line)] sm:grid-cols-4">
            {[
              { l: "Label", v: tenant?.tax_label ?? "—" },
              { l: "Rate", v: pct(Number(tenant?.tax_rate ?? 0)) },
              { l: "Registration", v: tenant?.tax_number ?? "—" },
              { l: "Currency", v: tenant?.base_currency ?? "—" },
            ].map((f) => (
              <div key={f.l} className="bg-[var(--surface)] px-5 py-3.5">
                <dt className="eyebrow mb-1">{f.l}</dt>
                <dd className="text-[0.95rem] font-medium">{f.v}</dd>
              </div>
            ))}
          </dl>
          <p className="border-t px-5 py-3 text-[0.82rem] text-[var(--text-soft)]">
            Output tax lands in <span className="font-mono">2120</span> and recoverable input tax
            in <span className="font-mono">1150</span>. The difference is what the VAT return asks
            you to pay — change the rate in <Link href="/settings" className="text-brand-600 hover:underline dark:text-brand-300">Settings</Link>.
          </p>
        </Card>
      </Reveal>
    </div>
  );
}
