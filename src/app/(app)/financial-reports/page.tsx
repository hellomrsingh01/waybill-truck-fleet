import { Scale, TrendingUp, Landmark, Receipt } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { FilterChips, ExportButton } from "@/components/ui/toolbar";
import { money, money2, pct, shortDate, num, isoDate, monthStart } from "@/lib/format";

export const dynamic = "force-dynamic";

const REPORTS = [
  { key: "trial", label: "Trial balance" },
  { key: "pnl", label: "Profit & loss" },
  { key: "balance", label: "Balance sheet" },
  { key: "vat", label: "VAT return" },
  { key: "ar", label: "Receivables" },
  { key: "ap", label: "Payables" },
];

const BUCKETS = ["current", "1-30", "31-60", "61-90", "90+"] as const;

export default async function FinancialReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; from?: string; to?: string }>;
}) {
  const { view = "trial", from, to } = await searchParams;
  const supabase = await createClient();

  const now = new Date();
  const periodFrom = from ?? monthStart(now);
  const periodTo = to ?? isoDate(now);

  const [
    { data: trial }, { data: pnl }, { data: bs }, { data: vat },
    { data: ar }, { data: ap }, { data: tenant },
  ] = await Promise.all([
    supabase.rpc("trial_balance", { p_as_of: periodTo }),
    supabase.rpc("profit_and_loss", { p_from: periodFrom, p_to: periodTo }),
    supabase.rpc("balance_sheet", { p_as_of: periodTo }),
    supabase.rpc("vat_return", { p_from: periodFrom, p_to: periodTo }),
    supabase.from("receivables_aging").select("*").order("days_overdue", { ascending: false }),
    supabase.from("payables_aging").select("*").order("days_overdue", { ascending: false }),
    supabase.from("tenants").select("name, tax_label, base_currency").single(),
  ]);

  const tb = trial ?? [];
  const tbDebit = tb.reduce((a, r) => a + Number(r.debit ?? 0), 0);
  const tbCredit = tb.reduce((a, r) => a + Number(r.credit ?? 0), 0);

  const income = (pnl ?? []).filter((r) => r.type === "income");
  const direct = (pnl ?? []).filter((r) => r.type === "expense" && String(r.code).startsWith("5"));
  const overhead = (pnl ?? []).filter((r) => r.type === "expense" && !String(r.code).startsWith("5"));
  const totalIncome = income.reduce((a, r) => a + Number(r.amount ?? 0), 0);
  const totalDirect = direct.reduce((a, r) => a + Number(r.amount ?? 0), 0);
  const totalOverhead = overhead.reduce((a, r) => a + Number(r.amount ?? 0), 0);
  const grossProfit = totalIncome - totalDirect;
  const netProfit = grossProfit - totalOverhead;

  const assets = (bs ?? []).filter((r) => r.type === "asset");
  const liabilities = (bs ?? []).filter((r) => r.type === "liability");
  const equity = (bs ?? []).filter((r) => r.type === "equity");
  const sum = (xs: { amount: number | null }[]) => xs.reduce((a, r) => a + Number(r.amount ?? 0), 0);

  const v = (vat ?? [])[0] as
    | { net_sales: number; output_tax: number; net_purchases: number; input_tax: number; payable: number }
    | undefined;

  const arOpen = (ar ?? []).filter((r) => Number(r.outstanding) > 0);
  const apOpen = (ap ?? []).filter((r) => Number(r.outstanding) > 0);

  const exportRows =
    view === "pnl" ? (pnl ?? [])
    : view === "balance" ? (bs ?? [])
    : view === "ar" ? arOpen
    : view === "ap" ? apOpen
    : tb;

  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader
        eyebrow="Finance &amp; accounting"
        title="Financial reports"
        subtitle={`Derived from posted journal lines, so a report and the ledger cannot disagree. Period ${shortDate(periodFrom)} to ${shortDate(periodTo)}.`}
        action={<ExportButton rows={exportRows as Record<string, unknown>[]} filename={`waybill-${view}`} />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Trial balance" value={tbDebit} format="money"
          tone={Math.round(tbDebit - tbCredit) === 0 ? "good" : "crit"}
          hint={Math.round(tbDebit - tbCredit) === 0 ? "Debits equal credits" : `Out by ${money2(tbDebit - tbCredit)}`}
          icon={<Scale className="size-4" />}
        />
        <StatTile
          label="Net profit, period" value={netProfit} format="money"
          tone={netProfit >= 0 ? "good" : "crit"}
          hint={totalIncome ? `${pct((netProfit / totalIncome) * 100)} of income` : undefined}
          icon={<TrendingUp className="size-4" />} delay={0.05}
        />
        <StatTile
          label={`${tenant?.tax_label ?? "VAT"} payable`} value={v?.payable ?? 0} format="money"
          tone={(v?.payable ?? 0) > 0 ? "warn" : "good"}
          hint={`Output ${money(v?.output_tax ?? 0)} · input ${money(v?.input_tax ?? 0)}`}
          icon={<Receipt className="size-4" />} delay={0.1}
        />
        <StatTile
          label="Net working capital"
          value={arOpen.reduce((a, r) => a + Number(r.outstanding ?? 0), 0)
               - apOpen.reduce((a, r) => a + Number(r.outstanding ?? 0), 0)}
          format="money" icon={<Landmark className="size-4" />} delay={0.15}
          hint="Owed to us, less what we owe"
        />
      </div>

      <div className="mt-4">
        <FilterChips options={REPORTS.map((r) => ({ key: r.key, label: r.label }))} />
      </div>

      <Reveal delay={0.2}>
        <Card className="mt-3 overflow-hidden">
          {/* ---------------- Trial balance ---------------- */}
          {view === "trial" ? (
            <>
              <CardHeader title="Trial balance" subtitle={`As at ${shortDate(periodTo)}`} />
              <Table>
                <thead>
                  <tr><Th>Code</Th><Th>Account</Th><Th>Type</Th><Th align="right">Debit</Th><Th align="right">Credit</Th></tr>
                </thead>
                <tbody>
                  {tb.map((r) => (
                    <Tr key={r.code}>
                      <Td className="font-mono text-[0.8rem]">{r.code}</Td>
                      <Td className="text-[0.88rem]">{r.name}</Td>
                      <Td className="text-[0.8rem] capitalize text-[var(--text-soft)]">{r.type}</Td>
                      <Td align="right">{Number(r.debit) ? money2(r.debit) : "—"}</Td>
                      <Td align="right">{Number(r.credit) ? money2(r.credit) : "—"}</Td>
                    </Tr>
                  ))}
                  <tr className="border-t-2 border-[var(--ink)] font-semibold">
                    <Td /><Td>Total</Td><Td />
                    <Td align="right">{money2(tbDebit)}</Td>
                    <Td align="right">{money2(tbCredit)}</Td>
                  </tr>
                </tbody>
              </Table>
            </>
          ) : null}

          {/* ---------------- Profit and loss ---------------- */}
          {view === "pnl" ? (
            <>
              <CardHeader title="Profit and loss" subtitle={`${shortDate(periodFrom)} to ${shortDate(periodTo)}`} />
              <Table>
                <tbody>
                  <tr><Td className="eyebrow pt-4" >Income</Td><Td /></tr>
                  {income.map((r) => (
                    <Tr key={r.code}>
                      <Td className="pl-8 text-[0.88rem]">{r.name}</Td>
                      <Td align="right">{money2(r.amount)}</Td>
                    </Tr>
                  ))}
                  <tr className="font-semibold">
                    <Td>Total income</Td><Td align="right">{money2(totalIncome)}</Td>
                  </tr>

                  <tr><Td className="eyebrow pt-4">Direct costs</Td><Td /></tr>
                  {direct.map((r) => (
                    <Tr key={r.code}>
                      <Td className="pl-8 text-[0.88rem]">{r.name}</Td>
                      <Td align="right">({money2(r.amount)})</Td>
                    </Tr>
                  ))}
                  <tr className="font-semibold">
                    <Td>Gross profit</Td>
                    <Td align="right" className="text-good-500 dark:text-good-300">
                      {money2(grossProfit)}
                      <span className="ml-2 text-[0.75rem] font-normal text-[var(--text-faint)]">
                        {totalIncome ? pct((grossProfit / totalIncome) * 100) : ""}
                      </span>
                    </Td>
                  </tr>

                  <tr><Td className="eyebrow pt-4">Overheads</Td><Td /></tr>
                  {overhead.map((r) => (
                    <Tr key={r.code}>
                      <Td className="pl-8 text-[0.88rem]">{r.name}</Td>
                      <Td align="right">({money2(r.amount)})</Td>
                    </Tr>
                  ))}
                  <tr className="border-t-2 border-[var(--ink)]">
                    <Td className="font-display text-[1.05rem] font-bold">Net profit</Td>
                    <Td align="right"
                      className={netProfit >= 0
                        ? "font-display text-[1.15rem] font-bold text-good-500 dark:text-good-300"
                        : "font-display text-[1.15rem] font-bold text-crit-500 dark:text-crit-300"}>
                      {money2(netProfit)}
                      <span className="ml-2 text-[0.75rem] font-normal text-[var(--text-faint)]">
                        {totalIncome ? pct((netProfit / totalIncome) * 100) : ""}
                      </span>
                    </Td>
                  </tr>
                </tbody>
              </Table>
            </>
          ) : null}

          {/* ---------------- Balance sheet ---------------- */}
          {view === "balance" ? (
            <>
              <CardHeader
                title="Balance sheet"
                subtitle={`As at ${shortDate(periodTo)}`}
                action={
                  <Badge tone={Math.round(sum(assets) - sum(liabilities) - sum(equity)) === 0 ? "good" : "crit"}>
                    {Math.round(sum(assets) - sum(liabilities) - sum(equity)) === 0
                      ? "Balances" : `Out by ${money(sum(assets) - sum(liabilities) - sum(equity))}`}
                  </Badge>
                }
              />
              <Table>
                <tbody>
                  <tr><Td className="eyebrow pt-4">Assets</Td><Td /></tr>
                  {assets.map((r) => (
                    <Tr key={r.code}>
                      <Td className="pl-8 text-[0.88rem]">{r.name}</Td>
                      <Td align="right">{money2(r.amount)}</Td>
                    </Tr>
                  ))}
                  <tr className="font-semibold"><Td>Total assets</Td><Td align="right">{money2(sum(assets))}</Td></tr>

                  <tr><Td className="eyebrow pt-4">Liabilities</Td><Td /></tr>
                  {liabilities.map((r) => (
                    <Tr key={r.code}>
                      <Td className="pl-8 text-[0.88rem]">{r.name}</Td>
                      <Td align="right">{money2(r.amount)}</Td>
                    </Tr>
                  ))}
                  <tr className="font-semibold"><Td>Total liabilities</Td><Td align="right">{money2(sum(liabilities))}</Td></tr>

                  <tr><Td className="eyebrow pt-4">Equity</Td><Td /></tr>
                  {equity.map((r) => (
                    <Tr key={r.code}>
                      <Td className="pl-8 text-[0.88rem]">{r.name}</Td>
                      <Td align="right">{money2(r.amount)}</Td>
                    </Tr>
                  ))}
                  <tr className="border-t-2 border-[var(--ink)] font-semibold">
                    <Td>Liabilities and equity</Td>
                    <Td align="right">{money2(sum(liabilities) + sum(equity))}</Td>
                  </tr>
                </tbody>
              </Table>
            </>
          ) : null}

          {/* ---------------- VAT return ---------------- */}
          {view === "vat" ? (
            <>
              <CardHeader
                title={`${tenant?.tax_label ?? "VAT"} return`}
                subtitle={`${shortDate(periodFrom)} to ${shortDate(periodTo)} · ${tenant?.name}`}
              />
              <Table>
                <tbody>
                  <Tr><Td className="text-[0.88rem]">Standard-rated supplies</Td><Td align="right">{money2(v?.net_sales ?? 0)}</Td></Tr>
                  <Tr><Td className="text-[0.88rem]">Output tax on supplies</Td><Td align="right" className="font-medium">{money2(v?.output_tax ?? 0)}</Td></Tr>
                  <Tr><Td className="text-[0.88rem]">Expenses and purchases</Td><Td align="right">{money2(v?.net_purchases ?? 0)}</Td></Tr>
                  <Tr><Td className="text-[0.88rem]">Recoverable input tax</Td><Td align="right" className="font-medium">({money2(v?.input_tax ?? 0)})</Td></Tr>
                  <tr className="border-t-2 border-[var(--ink)]">
                    <Td className="font-display text-[1.05rem] font-bold">
                      Net tax {(v?.payable ?? 0) >= 0 ? "payable" : "reclaimable"}
                    </Td>
                    <Td align="right" className="font-display text-[1.2rem] font-bold">
                      {money2(Math.abs(v?.payable ?? 0))}
                    </Td>
                  </tr>
                </tbody>
              </Table>
              <p className="border-t px-5 py-3 text-[0.82rem] text-[var(--text-soft)]">
                Output tax is everything credited to account 2120 in the period; input tax is
                everything debited to 1150. Both come from posted entries only — a draft invoice
                or an unapproved bill does not appear here.
              </p>
            </>
          ) : null}

          {/* ---------------- Aging ---------------- */}
          {view === "ar" || view === "ap" ? (
            (() => {
              const rows = view === "ar" ? arOpen : apOpen;
              const label = view === "ar" ? "Receivables" : "Payables";
              const buckets = BUCKETS.map((b) => ({
                bucket: b,
                total: rows.filter((r) => r.bucket === b).reduce((a, r) => a + Number(r.outstanding ?? 0), 0),
                count: rows.filter((r) => r.bucket === b).length,
              }));
              return (
                <>
                  <CardHeader
                    title={`${label} aging`}
                    subtitle={view === "ar" ? "What customers owe us" : "What we owe suppliers"}
                    action={
                      <span className="tnum text-[0.95rem] font-semibold">
                        {money(rows.reduce((a, r) => a + Number(r.outstanding ?? 0), 0))}
                      </span>
                    }
                  />
                  <div className="grid gap-px bg-[var(--line)] sm:grid-cols-5">
                    {buckets.map((b) => (
                      <div key={b.bucket} className="bg-[var(--surface)] px-5 py-4">
                        <p className="eyebrow">{b.bucket === "current" ? "Not yet due" : `${b.bucket} days`}</p>
                        <p className={
                          b.bucket === "90+" && b.total > 0
                            ? "mt-1.5 font-display text-[1.35rem] font-bold leading-none tnum text-crit-500 dark:text-crit-300"
                            : "mt-1.5 font-display text-[1.35rem] font-bold leading-none tnum"
                        }>{money(b.total)}</p>
                        <p className="mt-0.5 text-[0.72rem] text-[var(--text-faint)]">{num(b.count)} open</p>
                      </div>
                    ))}
                  </div>
                  {rows.length ? (
                    <Table>
                      <thead>
                        <tr>
                          <Th>{view === "ar" ? "Invoice" : "Bill"}</Th>
                          <Th>{view === "ar" ? "Customer" : "Supplier"}</Th>
                          <Th align="right">Due</Th><Th align="right">Overdue by</Th>
                          <Th align="right">Total</Th><Th align="right">Outstanding</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => (
                          <Tr key={r.id}>
                            <Td className="font-mono text-[0.8rem] font-medium">
                              {"invoice_no" in r ? r.invoice_no : r.bill_no}
                            </Td>
                            <Td className="text-[0.85rem]">
                              {"customer_name" in r ? r.customer_name : r.vendor_name}
                            </Td>
                            <Td align="right" className="text-[0.82rem]">
                              {shortDate("due_on" in r ? r.due_on : r.due_date)}
                            </Td>
                            <Td align="right">
                              {Number(r.days_overdue) > 0 ? (
                                <Badge tone={Number(r.days_overdue) > 60 ? "crit" : "warn"}>
                                  {num(r.days_overdue)}d
                                </Badge>
                              ) : <span className="text-[var(--text-faint)]">—</span>}
                            </Td>
                            <Td align="right">{money2(r.total)}</Td>
                            <Td align="right" className="font-medium">{money2(r.outstanding)}</Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  ) : <Empty title={`Nothing outstanding`} />}
                </>
              );
            })()
          ) : null}
        </Card>
      </Reveal>
    </div>
  );
}
