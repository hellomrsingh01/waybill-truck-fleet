import {
  Lock, LockOpen, ShieldCheck, MessageSquareWarning, TrendingUp,
  ArrowDownRight, CircleDollarSign, History,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Badge, Table, Th, Td, Tr, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { CreateButton, RowMenu, ActionFormButton } from "@/components/ui/crud";
import { partnerFields, partnerTxnFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { today } from "@/lib/options";
import { money, money2, shortDate, pct, num, relative } from "@/lib/format";
import { SubmitPeriodButton, ApproveButton } from "./period-actions";
import { canWriteOps } from "@/lib/roles";

export const dynamic = "force-dynamic";

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

const TXN_LABEL: Record<string, string> = {
  capital_in: "Capital in",
  capital_out: "Capital out",
  drawing: "Drawing",
  profit_share: "Profit share",
  adjustment: "Adjustment",
};

export default async function PartnersPage() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  const { data: meProfile } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  const canWrite = canWriteOps(meProfile?.role);

  const [
    { data: statements },
    { data: periods },
    { data: txns },
    { data: disputes },
    { data: partners },
    { data: approvals },
  ] = await Promise.all([
    supabase.from("partner_statements").select("*").order("ownership_pct", { ascending: false }),
    supabase.from("periods").select("*").order("year", { ascending: false }).order("month", { ascending: false }).limit(12),
    supabase.from("partner_transactions").select("*, partners(name)").is("deleted_at", null)
      .order("occurred_on", { ascending: false }).limit(25),
    supabase.from("entry_disputes").select("*").eq("status", "open").order("created_at", { ascending: false }),
    supabase.from("partners").select("*").is("deleted_at", null),
    supabase.from("period_approvals").select("*"),
  ]);

  const me = partners?.find((p) => p.profile_id === user?.id);
  const rows = statements ?? [];
  const partnerOpts = toOptions(partners, (p) => p.name);
  const pFields = partnerFields();
  const txnFields = partnerTxnFields(partnerOpts);

  const totals = rows.reduce(
    (a, r) => ({
      capital: a.capital + Number(r.capital_in ?? 0) - Number(r.capital_out ?? 0),
      drawings: a.drawings + Number(r.drawings ?? 0),
      profit: a.profit + Number(r.profit_share ?? 0),
    }),
    { capital: 0, drawings: 0, profit: 0 },
  );

  const now = new Date();
  const openPeriod = periods?.find((p) => p.status !== "closed");
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const hasCurrentPeriod = periods?.some(
    (p) => p.year === currentYear && p.month === currentMonth,
  );

  const approvalsFor = (periodId: string) =>
    (approvals ?? []).filter((a) => a.period_id === periodId);

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Governance"
        title="Partner ledger"
        subtitle="One set of figures, visible identically to every partner. Months close only when all of them have signed, and a closed month refuses edits at the database — corrections go in as dated reversing entries, never as changes to history."
        action={canWrite ? (
          <>
            <ActionFormButton table="partner_transactions" label="Post entry" size="md"
              title="Post a ledger entry"
              description="Capital introduced, capital withdrawn, or a drawing. Dating it inside a closed month is refused."
              fields={txnFields} defaults={{ kind: "drawing", occurred_on: today() }} />
            <CreateButton table="partners" label="Add partner" fields={pFields}
              description="Ownership drives how profit is split once a month closes."
              defaults={{ is_active: true, ownership_pct: 0, monthly_salary: 0, joined_on: today() }} />
          </>
        ) : undefined}
      />

      {/* Position */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Capital in the business" value={totals.capital} format="money"
          icon={<CircleDollarSign className="size-4" />} delay={0} />
        <StatTile label="Profit allocated to date" value={totals.profit} format="money" tone="good"
          icon={<TrendingUp className="size-4" />} delay={0.05} />
        <StatTile label="Drawings taken" value={totals.drawings} format="money" tone="warn"
          icon={<ArrowDownRight className="size-4" />} delay={0.1} />
        <StatTile label="Months closed and locked" value={(periods ?? []).filter((p) => p.status === "closed").length}
          format="int" icon={<Lock className="size-4" />} delay={0.15} />
      </div>

      {/* Statements */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {rows.map((r, i) => {
          const balance = Number(r.balance ?? 0);
          return (
            <Reveal key={r.partner_id} delay={0.2 + i * 0.06}>
              <Card className="h-full">
                <CardHeader
                  title={r.name ?? "—"}
                  subtitle={`${num(r.ownership_pct, 0)}% ownership`}
                  action={
                    <span className="flex items-center gap-1.5">
                      {r.partner_id === me?.id ? <Badge tone="brand">You</Badge> : null}
                      {(() => {
                        const src = partners?.find((p) => p.id === r.partner_id);
                        return src && canWrite ? (
                          <RowMenu table="partners" id={src.id} subject={src.name}
                            voidLabel="Remove partner" fields={pFields}
                            initial={{
                              name: src.name, ownership_pct: src.ownership_pct,
                              email: src.email ?? "", phone: src.phone ?? "",
                              monthly_salary: src.monthly_salary,
                              joined_on: src.joined_on ?? "", is_active: src.is_active,
                            }} />
                        ) : null;
                      })()}
                    </span>
                  }
                />
                <dl className="px-5 py-4">
                  {[
                    { l: "Capital contributed", v: Number(r.capital_in), sign: "+" },
                    { l: "Capital withdrawn", v: Number(r.capital_out), sign: "−" },
                    { l: "Profit share allocated", v: Number(r.profit_share), sign: "+" },
                    { l: "Salary and adjustments", v: Number(r.adjustments), sign: "+" },
                    { l: "Drawings taken", v: Number(r.drawings), sign: "−" },
                  ].map((row) => (
                    <div key={row.l} className="flex items-baseline justify-between border-b py-1.5 last:border-0">
                      <dt className="text-[0.85rem] text-[var(--text-soft)]">{row.l}</dt>
                      <dd className="tnum text-[0.88rem]">
                        {row.v ? `${row.sign}${money2(row.v)}` : "—"}
                      </dd>
                    </div>
                  ))}
                  <div className="mt-3 flex items-baseline justify-between border-t pt-3">
                    <dt className="font-display text-[1rem] font-semibold">Closing balance</dt>
                    <dd className="font-display text-[1.5rem] font-bold leading-none tnum">
                      {money2(balance)}
                    </dd>
                  </div>
                </dl>
              </Card>
            </Reveal>
          );
        })}
      </div>

      {/* Periods */}
      <Reveal delay={0.34}>
        <Card className="mt-4">
          <CardHeader
            title="Accounting periods"
            subtitle="A closed month cannot be edited by anyone, including whoever closed it"
            action={
              canWrite && !hasCurrentPeriod ? (
                <SubmitPeriodButton year={currentYear} month={currentMonth} />
              ) : null
            }
          />
          {periods?.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Month</Th>
                  <Th align="right">Revenue</Th>
                  <Th align="right">Expenses</Th>
                  <Th align="right">Net profit</Th>
                  <Th align="right">Unreceipted</Th>
                  <Th>Approvals</Th>
                  <Th>State</Th>
                  <Th align="right"></Th>
                </tr>
              </thead>
              <tbody>
                {periods.map((p) => {
                  const net = Number(p.net_profit ?? 0);
                  const aps = approvalsFor(p.id);
                  const signed = aps.filter((a) => a.approved).length;
                  const mine = aps.find((a) => a.partner_id === me?.id);
                  return (
                    <Tr key={p.id}>
                      <Td className="font-medium">
                        {MONTHS[p.month - 1]} {p.year}
                      </Td>
                      <Td align="right">{money(p.revenue)}</Td>
                      <Td align="right">{money(p.expenses)}</Td>
                      <Td
                        align="right"
                        className={
                          net >= 0
                            ? "font-medium text-good-500 dark:text-good-300"
                            : "font-medium text-crit-500 dark:text-crit-300"
                        }
                      >
                        {money(net)}
                        <span className="ml-1.5 text-[0.72rem] text-[var(--text-faint)]">
                          {p.revenue ? pct((net / Number(p.revenue)) * 100) : ""}
                        </span>
                      </Td>
                      <Td align="right">
                        {Number(p.unreceipted) > 0 ? (
                          <Badge tone="warn">{money(p.unreceipted)}</Badge>
                        ) : (
                          <span className="text-[var(--text-faint)]">—</span>
                        )}
                      </Td>
                      <Td>
                        <span className="flex items-center gap-1">
                          {aps.map((a) => (
                            <span
                              key={a.id}
                              title={a.approved ? "Approved" : "Awaiting signature"}
                              className={
                                a.approved
                                  ? "size-2 rounded-full bg-good-500"
                                  : "size-2 rounded-full border border-[var(--line-strong)]"
                              }
                            />
                          ))}
                          <span className="ml-1 text-[0.75rem] text-[var(--text-faint)] tnum">
                            {signed}/{aps.length || (partners?.length ?? 0)}
                          </span>
                        </span>
                      </Td>
                      <Td>
                        {p.status === "closed" ? (
                          <Badge tone="good">
                            <Lock className="size-3" /> Closed
                          </Badge>
                        ) : p.status === "pending_approval" ? (
                          <Badge tone="warn">
                            <LockOpen className="size-3" /> Awaiting approval
                          </Badge>
                        ) : (
                          <Badge tone="neutral">Open</Badge>
                        )}
                      </Td>
                      <Td align="right">
                        {p.status === "pending_approval" && me ? (
                          <ApproveButton periodId={p.id} alreadyApproved={!!mine?.approved} />
                        ) : p.status === "closed" ? (
                          <span className="text-[0.74rem] text-[var(--text-faint)]">
                            {relative(p.closed_at)}
                          </span>
                        ) : null}
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          ) : (
            <Empty
              title="No periods yet"
              hint="Send the current month for approval to start the cycle."
            />
          )}
          {openPeriod?.status === "pending_approval" ? (
            <div className="mx-5 mb-5 mt-1 flex items-start gap-2.5 rounded-md border border-brand-200 bg-brand-50 px-3 py-2.5 dark:border-brand-800 dark:bg-brand-900/25">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-600 dark:text-brand-300" />
              <p className="text-[0.82rem] text-[var(--text-soft)]">
                When the last partner approves, the profit share is allocated to each
                partner&apos;s ledger automatically and the month locks. Nothing dated inside it
                can be written again — the database rejects it, not the interface.
              </p>
            </div>
          ) : null}
        </Card>
      </Reveal>

      {/* Disputes + ledger */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.35fr]">
        <Reveal delay={0.4}>
          <Card className="h-full">
            <CardHeader
              title="Flagged entries"
              subtitle="Raised by a partner. Nothing is removed — the disagreement joins the record."
            />
            {disputes?.length ? (
              <ul className="divide-y">
                {disputes.map((d) => (
                  <li key={d.id} className="px-5 py-3.5">
                    <div className="mb-1 flex items-center gap-2">
                      <MessageSquareWarning className="size-4 text-warn-500" />
                      <span className="text-[0.82rem] font-medium">{d.raised_name}</span>
                      <span className="text-[0.72rem] text-[var(--text-faint)]">
                        {relative(d.created_at)}
                      </span>
                      <Badge tone="warn" className="ml-auto">Open</Badge>
                    </div>
                    <p className="text-[0.85rem] text-[var(--text-soft)]">&ldquo;{d.reason}&rdquo;</p>
                    <p className="mt-1 font-mono text-[0.7rem] text-[var(--text-faint)]">
                      {d.table_name} · {d.record_id.slice(0, 8)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="Nothing flagged" hint="No partner has queried an entry." />
            )}
          </Card>
        </Reveal>

        <Reveal delay={0.46}>
          <Card className="h-full">
            <CardHeader
              title="Ledger"
              subtitle="Capital, drawings and allocated profit"
              action={
                <span className="flex items-center gap-1.5 text-[0.75rem] text-[var(--text-faint)]">
                  <History className="size-3.5" /> Append only
                </span>
              }
            />
            {txns?.length ? (
              <Table>
                <thead>
                  <tr>
                    <Th>Date</Th>
                    <Th>Partner</Th>
                    <Th>Kind</Th>
                    <Th>Note</Th>
                    <Th align="right">Amount</Th>
                    <Th align="right"></Th>
                  </tr>
                </thead>
                <tbody>
                  {txns.map((t) => {
                    const out = t.kind === "drawing" || t.kind === "capital_out";
                    return (
                      <Tr key={t.id}>
                        <Td className="whitespace-nowrap text-[0.82rem]">{shortDate(t.occurred_on)}</Td>
                        <Td className="text-[0.84rem]">
                          {(t.partners as { name: string } | null)?.name ?? "—"}
                        </Td>
                        <Td>
                          <Badge tone={out ? "warn" : t.kind === "profit_share" ? "good" : "neutral"}>
                            {TXN_LABEL[t.kind] ?? t.kind}
                          </Badge>
                        </Td>
                        <Td className="max-w-[220px] truncate text-[0.8rem] text-[var(--text-soft)]">
                          {t.note}
                        </Td>
                        <Td align="right" className="font-medium">
                          <span className={out ? "text-warn-600 dark:text-warn-300" : ""}>
                            {out ? "−" : "+"}
                            {money2(t.amount)}
                          </span>
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
            ) : (
              <Empty title="No ledger entries yet" />
            )}
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
