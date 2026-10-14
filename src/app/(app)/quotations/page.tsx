import { FileSignature, Trophy, TrendingDown, Percent } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { CreateButton, RowMenu } from "@/components/ui/crud";
import { FilterChips, SearchBox, ExportButton } from "@/components/ui/toolbar";
import { quoteFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { today } from "@/lib/options";
import { money, shortDate, num } from "@/lib/format";

export const dynamic = "force-dynamic";

const TONE: Record<string, "good" | "warn" | "brand" | "crit" | "neutral"> = {
  draft: "neutral", sent: "brand", accepted: "good",
  rejected: "crit", expired: "warn", revised: "neutral",
};
const FUNNEL = ["draft", "sent", "accepted", "rejected", "expired"] as const;

export default async function QuotationsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const { view = "all", q } = await searchParams;
  const supabase = await createClient();

  const [{ data: quotes }, { data: customers }] = await Promise.all([
    supabase.from("quotation_pipeline").select("*").order("issued_on", { ascending: false }),
    supabase.from("customers").select("id, code, name").is("deleted_at", null).order("name"),
  ]);

  const all = quotes ?? [];
  const won = all.filter((x) => x.status === "accepted");
  const lost = all.filter((x) => x.status === "rejected" || x.status === "expired");
  const out = all.filter((x) => x.status === "sent");
  const decided = won.length + lost.length;
  const winRate = decided ? (won.length / decided) * 100 : 0;

  const counts = { all: all.length, open: out.length, won: won.length, lost: lost.length };
  let rows = all;
  if (view === "open") rows = out;
  else if (view === "won") rows = won;
  else if (view === "lost") rows = lost;
  if (q) {
    const needle = q.toLowerCase();
    rows = rows.filter((x) =>
      [x.quote_no, x.origin, x.destination, x.notes, x.customer_name]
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
        eyebrow="Finance &amp; accounting"
        title="Quotations"
        subtitle="The pipeline in front of the fleet. What is out for response, what was won, and — the number most operators never keep — why the rest were lost."
        action={
          <>
            <ExportButton rows={csv} filename="quotations" />
            <CreateButton table="quotations" label="New quotation" fields={fields}
              defaults={{ issued_on: today(), status: "draft" }} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Out for response" value={sum(out)} format="money" hint={`${num(out.length)} quotations`} tone="brand" icon={<FileSignature className="size-4" />} />
        <StatTile label="Won" value={sum(won)} format="money" hint={`${num(won.length)} accepted`} tone="good" icon={<Trophy className="size-4" />} delay={0.05} />
        <StatTile label="Lost or expired" value={sum(lost)} format="money" hint={`${num(lost.length)} decided against us`} tone="crit" icon={<TrendingDown className="size-4" />} delay={0.1} />
        <StatTile label="Win rate" value={winRate} format="pct" hint={`${won.length} of ${decided} decided`} tone={winRate >= 50 ? "good" : "warn"} icon={<Percent className="size-4" />} delay={0.15} />
      </div>

      <Reveal delay={0.2}>
        <Card className="mt-4 overflow-hidden">
          <CardHeader title="Pipeline" subtitle="Value by stage" />
          <div className="grid gap-px bg-[var(--line)] sm:grid-cols-5">
            {FUNNEL.map((st) => {
              const group = all.filter((x) => x.status === st);
              return (
                <div key={st} className="bg-[var(--surface)] px-5 py-4">
                  <p className="eyebrow capitalize">{st}</p>
                  <p className="mt-1.5 font-display text-[1.35rem] font-bold leading-none tnum">
                    {money(sum(group))}
                  </p>
                  <p className="mt-0.5 text-[0.72rem] text-[var(--text-faint)]">
                    {num(group.length)} quotation{group.length === 1 ? "" : "s"}
                  </p>
                </div>
              );
            })}
          </div>
        </Card>
      </Reveal>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <FilterChips options={[
          { key: "all", label: "All", count: counts.all },
          { key: "open", label: "Out for response", count: counts.open },
          { key: "won", label: "Won", count: counts.won },
          { key: "lost", label: "Lost", count: counts.lost },
        ]} />
        <SearchBox placeholder="Search quotations…" />
      </div>

      <Reveal delay={0.26}>
        <Card className="mt-3 overflow-hidden">
          {rows.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Quote</Th><Th>Customer</Th><Th>Route</Th><Th>Cargo</Th>
                  <Th align="right">Issued</Th><Th align="right">Valid until</Th>
                  <Th align="right">Value</Th><Th>Status</Th><Th align="right"></Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => (
                    <Tr key={x.id}>
                      <Td className="font-mono text-[0.8rem] font-medium">{x.quote_no}</Td>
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
                        <Badge tone={TONE[x.status ?? ""] ?? "neutral"}>{x.status}</Badge>
                        {x.lost_reason ? (
                          <span className="block max-w-[150px] truncate text-[0.7rem] text-[var(--text-faint)]">
                            {x.lost_reason}
                          </span>
                        ) : null}
                      </Td>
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
                    </Tr>
                  ))}
              </tbody>
            </Table>
          ) : <Empty title="No quotations match" />}
        </Card>
      </Reveal>
    </div>
  );
}
