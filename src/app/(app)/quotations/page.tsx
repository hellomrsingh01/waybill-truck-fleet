import Link from "next/link";
import { FileText, Banknote, Trophy, TrendingDown, Percent, Receipt, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { RowMenu } from "@/components/ui/crud";
import { FilterChips, SearchBox, ExportButton } from "@/components/ui/toolbar";
import { quoteFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { QUOTE_STATUS } from "@/lib/options";
import { money, shortDate, num, pct, monthStart } from "@/lib/format";
import { canWriteOps } from "@/lib/roles";

export const dynamic = "force-dynamic";

const LABEL = new Map(QUOTE_STATUS.map((o) => [o.value, o.label]));
const TONE: Record<string, "good" | "warn" | "brand" | "crit" | "neutral"> = {
  draft: "neutral", sent: "brand", approved: "brand", accepted: "good",
  rejected: "crit", expired: "warn", revised: "neutral",
};
const FUNNEL = [
  { key: "draft", dot: "bg-[var(--text-faint)]", bar: "bg-[var(--text-faint)]" },
  { key: "sent", dot: "bg-brand-500", bar: "bg-brand-500" },
  { key: "approved", dot: "bg-brand-700", bar: "bg-brand-700" },
  { key: "accepted", dot: "bg-good-500", bar: "bg-good-500" },
  { key: "rejected", dot: "bg-crit-500", bar: "bg-crit-500" },
  { key: "expired", dot: "bg-warn-500", bar: "bg-warn-500" },
  { key: "revised", dot: "bg-brand-300", bar: "bg-brand-300" },
] as const;
const OPEN = new Set(["draft", "sent", "approved", "revised"]);

export default async function QuotationsPage({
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

  const [{ data: quotes }, { data: customers }] = await Promise.all([
    supabase.from("quotation_pipeline").select("*").order("issued_on", { ascending: false }),
    supabase.from("customers").select("id, code, name").is("deleted_at", null).order("name"),
  ]);

  const all = quotes ?? [];
  const of = (status: string) => all.filter((x) => x.status === status);
  const won = of("accepted");
  const rejected = of("rejected");
  const expired = of("expired");
  const sent = of("sent");
  const draft = of("draft");
  const open = all.filter((x) => OPEN.has(x.status ?? ""));
  const lost = rejected.length + expired.length;
  const decided = won.length + lost;
  const winRate = decided ? (won.length / decided) * 100 : 0;
  const month = monthStart();
  const wonMtd = won.filter((x) => (x.decided_on ?? x.issued_on ?? "") >= month);
  const expiring = open.filter((x) => x.days_left != null && x.days_left >= 0 && x.days_left < 7);
  const hot = open.filter((x) => Number(x.total ?? 0) >= 1_000_000);
  const avg = all.length ? all.reduce((a, x) => a + Number(x.total ?? 0), 0) / all.length : 0;

  let rows = all;
  if (view === "open") rows = open;
  else if (view === "draft" || view === "sent" || view === "accepted" || view === "rejected" || view === "expired") {
    rows = of(view);
  } else if (view === "expiring") rows = expiring;
  else if (view === "hot") rows = hot;
  if (q) {
    const needle = q.toLowerCase();
    rows = rows.filter((x) =>
      [x.quote_no, x.origin, x.destination, x.cargo_type, x.notes, x.customer_name, (x as { subject?: string | null }).subject]
        .some((v) => String(v ?? "").toLowerCase().includes(needle)));
  }

  const sum = (xs: typeof all) => xs.reduce((a, x) => a + Number(x.total ?? 0), 0);
  const fields = quoteFields(toOptions(customers, (c) => `${c.code} · ${c.name}`));
  const csv = rows.map((x) => ({
    quote_no: x.quote_no, customer: x.customer_name ?? "",
    route: `${x.origin} → ${x.destination}`, issued_on: x.issued_on,
    valid_until: x.valid_until, status: x.status, total: x.total, lost_reason: x.lost_reason,
  }));

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHeader
        eyebrow="Sales · RFQ pipeline"
        title="Quotations"
        subtitle={`${num(open.length)} open · ${money(sum(open))} in active pipeline`}
        action={
          <>
            <ExportButton rows={csv} filename="quotations" />
            {canWrite ? (
            <Link href="/quotations/new" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand-600 px-3.5 text-[0.875rem] font-medium text-white shadow-sm hover:bg-brand-700">
              <Plus className="size-3.5" /> New quotation
            </Link>
            ) : null}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <StatTile label="Total quotations" value={all.length} format="int" hint={`${num(draft.length)} draft · ${num(sent.length)} sent`} icon={<FileText className="size-4" />} />
        <StatTile label="Pipeline value" value={sum(sent)} format="money" hint="out for response" tone="brand" icon={<Banknote className="size-4" />} delay={0.04} />
        <StatTile label="Won (MTD)" value={wonMtd.length} format="int" hint={money(sum(wonMtd))} tone="good" icon={<Trophy className="size-4" />} delay={0.08} />
        <StatTile label="Lost" value={rejected.length} format="int" hint={`${num(expired.length)} expired`} tone="crit" icon={<TrendingDown className="size-4" />} delay={0.12} />
        <StatTile label="Win rate" value={winRate} format="pct" hint={`${won.length} of ${decided} decided`} tone={winRate >= 50 ? "good" : "warn"} icon={<Percent className="size-4" />} delay={0.16} />
        <StatTile label="Avg ticket" value={avg} format="money" hint="per quotation" icon={<Receipt className="size-4" />} delay={0.2} />
      </div>

      <Reveal delay={0.24}>
        <Card className="mt-4 overflow-hidden">
          <div className="border-b px-5 py-4">
            <h2 className="font-display text-[1.05rem] font-semibold">Pipeline funnel</h2>
            <p className="text-[0.8rem] text-[var(--text-soft)]">By status</p>
          </div>
          <div className="flex flex-col gap-2.5 px-5 py-4">
            {FUNNEL.map((stage) => {
              const group = of(stage.key);
              const value = sum(group);
              const peak = Math.max(...FUNNEL.map((s) => sum(of(s.key))), 0);
              const width = peak ? (value / peak) * 100 : 0;
              return (
                <div key={stage.key} className="grid grid-cols-[8.5rem_1fr_7rem] items-center gap-3">
                  <span className="inline-flex items-center gap-2 text-[0.85rem]">
                    <span className={`size-2 shrink-0 rounded-full ${stage.dot}`} />
                    {LABEL.get(stage.key) ?? stage.key}
                  </span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-sunk)]">
                    <span className={`block h-full rounded-full ${stage.bar}`} style={{ width: `${width}%` }} />
                  </span>
                  <span className="text-right text-[0.85rem] tnum text-[var(--text-soft)]">{money(value)}</span>
                </div>
              );
            })}
          </div>
          <div className="grid gap-px border-t bg-[var(--line)] sm:grid-cols-3">
            <div className="bg-[var(--surface)] px-5 py-4">
              <p className="eyebrow">Win rate</p>
              <p className="mt-1 font-display text-[1.35rem] font-bold leading-none text-crit-500 tnum">{pct(winRate, 0)}</p>
              <p className="mt-1 text-[0.75rem] text-[var(--text-faint)]">{won.length} won · {rejected.length} lost · {expired.length} expired</p>
            </div>
            <div className="bg-[var(--surface)] px-5 py-4">
              <p className="eyebrow">Win book</p>
              <p className="mt-1 font-display text-[1.35rem] font-bold leading-none text-good-600 tnum dark:text-good-300">{money(sum(won))}</p>
              <p className="mt-1 text-[0.75rem] text-[var(--text-faint)]">accepted · converted to invoices</p>
            </div>
            <div className="bg-[var(--surface)] px-5 py-4">
              <p className="eyebrow">Slipped</p>
              <p className="mt-1 font-display text-[1.35rem] font-bold leading-none text-crit-500 tnum">{money(sum(rejected) + sum(expired))}</p>
              <p className="mt-1 text-[0.75rem] text-[var(--text-faint)]">rejected + expired</p>
            </div>
          </div>
        </Card>
      </Reveal>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <FilterChips options={[
          { key: "all", label: "All", count: all.length },
          { key: "open", label: "Open", count: open.length },
          { key: "draft", label: "Draft", count: draft.length },
          { key: "sent", label: "Sent", count: sent.length },
          { key: "accepted", label: "Accepted", count: won.length },
          { key: "rejected", label: "Rejected", count: rejected.length },
          { key: "expired", label: "Expired", count: expired.length },
          { key: "expiring", label: "Expiring <7d", count: expiring.length },
          { key: "hot", label: "Hot ≥1M", count: hot.length },
        ]} />
        <SearchBox placeholder="Search quotation #, subject…" />
      </div>

      <Reveal delay={0.26}>
        <Card className="mt-3 overflow-hidden">
          {rows.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Quote</Th><Th>Customer</Th><Th>Route</Th><Th>Cargo</Th>
                  <Th align="right">Issued</Th><Th align="right">Valid until</Th>
                  <Th align="right">Value</Th><Th>Status</Th>
                  {canWrite ? <Th align="right"></Th> : null}
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => (
                    <Tr key={x.id}>
                      <Td className="font-mono text-[0.8rem] font-medium">
                        <Link href={`/quotations/${x.id}`} className="hover:underline">{x.quote_no}</Link>
                      </Td>
                      <Td className="text-[0.85rem]">{x.customer_name}</Td>
                      <Td className="text-[0.84rem]">
                        {x.origin} <span className="text-[var(--text-faint)]">→</span> {x.destination}
                      </Td>
                      <Td className="text-[0.82rem] text-[var(--text-soft)]">{x.cargo_type}</Td>
                      <Td align="right" className="text-[0.82rem]">{shortDate(x.issued_on)}</Td>
                      <Td align="right" className="text-[0.82rem]">
                        {shortDate(x.valid_until)}
                        {x.is_expiring ? (
                          <span className="block text-[0.7rem] text-warn-600 dark:text-warn-300">
                            {x.is_lapsed ? "lapsed" : `${x.days_left}d left`}
                          </span>
                        ) : null}
                      </Td>
                      <Td align="right" className="font-medium">{money(x.total)}</Td>
                      <Td>
                        <Badge tone={TONE[x.status ?? ""] ?? "neutral"}>{LABEL.get(x.status ?? "") ?? x.status}</Badge>
                        {x.lost_reason ? (
                          <span className="block max-w-[150px] truncate text-[0.7rem] text-[var(--text-faint)]">
                            {x.lost_reason}
                          </span>
                        ) : null}
                      </Td>
                      {canWrite ? (
                      <Td align="right">
                        <RowMenu table="quotations" id={x.id!} subject={x.quote_no!}
                          voidLabel="Withdraw quotation" fields={fields}
                          initial={{
                            quote_no: x.quote_no, customer_id: x.customer_id, status: x.status,
                            cargo_type: x.cargo_type ?? "", origin: x.origin ?? "",
                            destination: x.destination ?? "", issued_on: x.issued_on,
                            valid_until: x.valid_until, subtotal: x.subtotal,
                            tax_amount: x.tax_amount, total: x.total,
                            decided_on: x.decided_on ?? "", lost_reason: x.lost_reason ?? "",
                            notes: x.notes ?? "",
                          }} />
                      </Td>
                      ) : null}
                    </Tr>
                  ))}
              </tbody>
            </Table>
          ) : <Empty icon={<FileText className="size-6" />} title="No quotations match" />}
        </Card>
      </Reveal>
    </div>
  );
}
