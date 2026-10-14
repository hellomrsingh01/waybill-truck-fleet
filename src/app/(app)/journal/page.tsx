import { BookText, Scale, CircleCheck, FileEdit } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { FilterChips, SearchBox, ExportButton } from "@/components/ui/toolbar";
import { money2, shortDate } from "@/lib/format";
import { NewEntryButton, ReverseButton } from "./entry-form";

export const dynamic = "force-dynamic";

const SOURCE_TONE: Record<string, "brand" | "good" | "warn" | "neutral" | "crit"> = {
  invoice: "good", payment_received: "good", supplier_bill: "warn",
  payment_made: "warn", expense: "crit", fuel: "crit",
  manual: "brand", opening_balance: "neutral", adjustment: "brand",
};

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const { view = "all", q } = await searchParams;
  const supabase = await createClient();

  const [{ data: entries }, { data: accounts }] = await Promise.all([
    supabase
      .from("journal_entries")
      .select("*, journal_lines(id, debit, credit, memo, accounts(code, name))")
      .is("deleted_at", null)
      .order("entry_date", { ascending: false })
      .order("entry_no", { ascending: false })
      .limit(120),
    supabase.from("accounts").select("code, name").is("deleted_at", null)
      .eq("is_header", false).eq("is_active", true).order("code"),
  ]);

  const all = entries ?? [];
  const counts = {
    all: all.length,
    manual: all.filter((e) => e.source === "manual").length,
    reversals: all.filter((e) => e.reverses_id).length,
  };

  let rows = all;
  if (view === "manual") rows = all.filter((e) => e.source === "manual");
  else if (view === "reversals") rows = all.filter((e) => e.reverses_id);
  if (q) {
    const needle = q.toLowerCase();
    rows = rows.filter((e) =>
      [e.entry_no, e.memo, e.reference, e.source]
        .some((v) => String(v ?? "").toLowerCase().includes(needle)));
  }

  const posted = all.filter((e) => e.status === "posted");
  const totalDebit = posted.reduce((a, e) => a + Number(e.total_debit ?? 0), 0);
  const totalCredit = posted.reduce((a, e) => a + Number(e.total_credit ?? 0), 0);

  const csv = rows.map((e) => ({
    entry_no: e.entry_no, date: e.entry_date, source: e.source, status: e.status,
    memo: e.memo, reference: e.reference, debit: e.total_debit, credit: e.total_credit,
  }));

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHeader
        eyebrow="Finance &amp; accounting"
        title="Journal"
        subtitle="Double-entry, and mostly written by the system: documents post themselves as they happen. Manual entries are for the things no document produces — depreciation, accruals, corrections."
        action={
          <>
            <ExportButton rows={csv} filename="journal" />
            <NewEntryButton accounts={accounts ?? []} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Entries" value={all.length} format="int" icon={<BookText className="size-4" />} />
        <StatTile label="Posted" value={posted.length} format="int" tone="good" icon={<CircleCheck className="size-4" />} delay={0.05} />
        <StatTile label="Keyed by hand" value={counts.manual} format="int" hint={`${all.length - counts.manual} posted automatically`} icon={<FileEdit className="size-4" />} delay={0.1} />
        <StatTile
          label="Total debits" value={totalDebit} format="money" icon={<Scale className="size-4" />}
          tone={Math.round(totalDebit - totalCredit) === 0 ? "good" : "crit"}
          hint={
            Math.round(totalDebit - totalCredit) === 0
              ? "Equal to credits"
              : `Out by ${money2(totalDebit - totalCredit)}`
          }
          delay={0.15}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <FilterChips options={[
          { key: "all", label: "All", count: counts.all },
          { key: "manual", label: "Manual", count: counts.manual },
          { key: "reversals", label: "Reversals", count: counts.reversals },
        ]} />
        <SearchBox placeholder="Search by number, narrative or reference…" />
      </div>

      <Reveal delay={0.2}>
        <Card className="mt-3 overflow-hidden">
          {rows.length ? (
            <div className="divide-y">
              {rows.map((e) => {
                const lines = (e.journal_lines ?? []) as {
                  id: string; debit: number; credit: number; memo: string | null;
                  accounts: { code: string; name: string } | null;
                }[];
                return (
                  <div key={e.id} className="px-5 py-3.5">
                    <div className="mb-2 flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-[0.82rem] font-medium">{e.entry_no}</span>
                      <span className="text-[0.8rem] text-[var(--text-soft)]">
                        {shortDate(e.entry_date)}
                      </span>
                      <Badge tone={SOURCE_TONE[e.source] ?? "neutral"}>
                        {e.source.replace(/_/g, " ")}
                      </Badge>
                      {e.reverses_id ? <Badge tone="crit">reversal</Badge> : null}
                      <span className="min-w-0 flex-1 truncate text-[0.86rem]">{e.memo}</span>
                      <span className="tnum text-[0.88rem] font-semibold">
                        {money2(e.total_debit)}
                      </span>
                      {e.status === "posted" && !e.reverses_id ? (
                        <ReverseButton id={e.id} entryNo={e.entry_no} />
                      ) : (
                        <Badge tone="neutral">{e.status}</Badge>
                      )}
                    </div>
                    <table className="w-full text-[0.8rem]">
                      <tbody>
                        {lines.map((l) => (
                          <tr key={l.id} className="text-[var(--text-soft)]">
                            <td className="w-16 py-0.5 font-mono text-[0.74rem]">
                              {l.accounts?.code}
                            </td>
                            <td className="py-0.5">{l.accounts?.name}</td>
                            <td className="py-0.5 text-[var(--text-faint)]">{l.memo}</td>
                            <td className="w-28 py-0.5 text-right tnum">
                              {Number(l.debit) ? money2(l.debit) : ""}
                            </td>
                            <td className="w-28 py-0.5 text-right tnum">
                              {Number(l.credit) ? money2(l.credit) : ""}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>
          ) : (
            <Empty title="No entries match" hint="Trading documents post here as they are raised." />
          )}
        </Card>
      </Reveal>
    </div>
  );
}
