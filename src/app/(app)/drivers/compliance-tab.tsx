import { Card, Table, Th, Td, Tr, Empty, Badge } from "@/components/ui/primitives";
import { FilterChips, SearchBox, SelectFilter } from "@/components/ui/toolbar";
import { pct } from "@/lib/format";

type SlotState = "valid" | "expiring" | "expired" | "missing";

export type CompliancePerson = { id: string; name: string; code: string };

export type CompliancePaper = {
  driver_id: string | null;
  category: string;
  doc_type: string;
  training_category: string | null;
  expires_on: string | null;
  state: string | null;
  days_left: number | null;
};

const RANK: Record<SlotState, number> = { valid: 3, expiring: 2, expired: 1, missing: 0 };

function slotOf(paper: CompliancePaper): { state: SlotState; days: number | null } {
  if (!paper.expires_on) return { state: "valid", days: null };
  const state = paper.state;
  if (state === "expired" || state === "expiring" || state === "valid") {
    return { state, days: paper.days_left };
  }
  return { state: "valid", days: paper.days_left };
}

function Cell({ state, days }: { state: SlotState; days: number | null }) {
  if (state === "missing") {
    return (
      <span
        title="Not on file"
        className="mx-auto grid size-6 place-items-center rounded border border-dashed border-[var(--line)] text-[0.68rem] text-[var(--text-faint)]"
      >
        –
      </span>
    );
  }
  const tone =
    state === "expired"
      ? "border-crit-300/60 bg-crit-50 text-crit-600 dark:border-crit-500/30 dark:bg-crit-500/15 dark:text-crit-300"
      : state === "expiring"
        ? "border-warn-300/60 bg-warn-50 text-warn-600 dark:border-warn-500/30 dark:bg-warn-500/15 dark:text-warn-300"
        : "border-good-300/60 bg-good-50 text-good-600 dark:border-good-500/30 dark:bg-good-500/15 dark:text-good-300";
  const label = state === "expired" ? "!" : state === "expiring" ? String(days ?? "") : "✓";
  return (
    <span
      title={
        state === "expired"
          ? `Expired ${Math.abs(days ?? 0)} days ago`
          : state === "expiring"
            ? `${days} days remaining`
            : days == null
              ? "On file"
              : "Valid"
      }
      className={`mx-auto grid size-6 place-items-center rounded border text-[0.65rem] font-semibold tnum ${tone}`}
    >
      {label}
    </span>
  );
}

export function EmployeeCompliance({
  people,
  papers,
  docColumns,
  trainingColumns,
  q = "",
  who = "",
  matrix = "docs",
}: {
  people: CompliancePerson[];
  papers: CompliancePaper[];
  docColumns: { key: string; short: string; label: string }[];
  trainingColumns: { key: string; short: string; label: string }[];
  q?: string;
  who?: string;
  matrix?: string;
}) {
  const training = matrix === "training";
  const cols = training ? trainingColumns : docColumns;
  const needle = q.trim().toLowerCase();
  const shown = people.filter((p) => {
    if (who && p.id !== who) return false;
    if (!needle) return true;
    return [p.name, p.code].some((v) => v.toLowerCase().includes(needle));
  });

  const grid = shown.map((person) => {
    const mine = papers.filter((p) => p.driver_id === person.id);
    const cells = cols.map((col) => {
      const hits = mine.filter((p) =>
        training
          ? p.category === "training" && p.training_category === col.key
          : p.category !== "training" && p.doc_type === col.key,
      );
      if (!hits.length) return { state: "missing" as SlotState, days: null };
      return hits
        .map(slotOf)
        .sort((a, b) => RANK[b.state] - RANK[a.state] || (b.days ?? -9999) - (a.days ?? -9999))[0];
    });
    const held = cells.filter((c) => c.state === "valid" || c.state === "expiring").length;
    const expired = cells.filter((c) => c.state === "expired").length;
    return { person, cells, held, expired };
  });

  const fully = grid.filter((r) => r.held === cols.length).length;
  const missing = grid.filter((r) => r.held + r.expired < cols.length).length;
  const critical = grid.filter((r) => r.expired > 0).length;
  const heldTotal = grid.reduce((a, r) => a + r.held, 0);
  const slotTotal = grid.length * cols.length;
  const score = slotTotal ? (heldTotal / slotTotal) * 100 : 0;
  const columnTotals = cols.map((_, i) => ({
    has: grid.filter((r) => r.cells[i].state === "valid" || r.cells[i].state === "expiring").length,
    of: grid.length,
  }));

  return (
    <Card className="mt-4 overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
        <FilterChips
          param="matrix"
          options={[
            { key: "docs", label: "Documents" },
            { key: "training", label: "Training" },
          ]}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2 px-5 pt-3">
        <Badge tone="neutral">{shown.length} {shown.length === 1 ? "employee" : "employees"}</Badge>
        <Badge tone="good">{fully} fully compliant</Badge>
        <Badge tone="warn">{missing} missing {training ? "training" : "documents"}</Badge>
        <Badge tone="crit">{critical} expired / critical</Badge>
        <span className="ml-auto text-[0.82rem]">
          <span className="font-display text-[1.1rem] font-bold tnum">{pct(score, 0)}</span>
          <span className="ml-1.5 text-[var(--text-faint)]">compliance</span>
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-5 py-3">
        <SearchBox placeholder="Search name or employee number…" />
        <SelectFilter
          param="who"
          allLabel="All employees"
          width="12rem"
          options={people.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))}
        />
        <span className="ml-auto text-[0.8rem] text-[var(--text-faint)]">
          {shown.length} {shown.length === 1 ? "employee" : "employees"}
        </span>
      </div>
      {shown.length ? (
        <div className="overflow-x-auto">
          <Table>
            <thead>
              <tr>
                <Th>Employee</Th>
                {cols.map((c) => (
                  <Th key={c.key} align="center" title={c.label}>{c.short}</Th>
                ))}
                <Th align="right">Score</Th>
              </tr>
            </thead>
            <tbody>
              {grid.map((r) => (
                <Tr key={r.person.id}>
                  <Td>
                    <span className="block text-[0.85rem] font-medium">{r.person.name}</span>
                    <span className="block font-mono text-[0.72rem] text-[var(--text-faint)]">{r.person.code}</span>
                  </Td>
                  {r.cells.map((cell, i) => (
                    <Td key={cols[i].key} align="center">
                      <Cell state={cell.state} days={cell.days} />
                    </Td>
                  ))}
                  <Td align="right">
                    <span className={
                      r.held === cols.length
                        ? "font-medium tnum text-good-500 dark:text-good-300"
                        : r.held === 0
                          ? "font-medium tnum text-crit-500 dark:text-crit-300"
                          : "font-medium tnum text-[var(--text-soft)]"
                    }>
                      {r.held}/{cols.length}
                    </span>
                  </Td>
                </Tr>
              ))}
              <tr className="border-t bg-[var(--surface-sunk)]">
                <Td className="font-semibold">Total</Td>
                {columnTotals.map((t, i) => (
                  <Td key={cols[i].key} align="center" className="tnum text-[0.78rem] font-medium">
                    {t.has}/{t.of}
                  </Td>
                ))}
                <Td align="right" className="font-semibold tnum">{heldTotal}/{slotTotal}</Td>
              </tr>
            </tbody>
          </Table>
        </div>
      ) : (
        <Empty title="No employees match" hint="Try another name, or show all employees." />
      )}
    </Card>
  );
}
