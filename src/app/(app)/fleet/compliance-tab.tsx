import { Card, Table, Th, Td, Tr, Empty, Badge } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/stat";
import { SearchBox, SelectFilter } from "@/components/ui/toolbar";
import { pct } from "@/lib/format";
import { DOC_COLUMNS } from "./shared";

export type Compliance = {
  id: string;
  plate: string | null;
  vehicle_code: string | null;
  company_vehicle_id: string | null;
  equipment_type: string | null;
  make: string | null;
  model: string | null;
  states: Record<string, string> | null;
  days_left: Record<string, number | null> | null;
  applicable: Record<string, boolean> | null;
  held: number | null;
  total: number | null;
  missing_required: number | null;
  missing_any: number | null;
  expired: number | null;
  expiring: number | null;
};

const LENS = [
  { value: "missing", label: "Missing required docs" },
  { value: "critical", label: "Has expired / critical" },
  { value: "compliant", label: "Fully compliant" },
];

/** One cell of the matrix. The colour is the whole point of the screen: an
 *  operator should be able to find the red square without reading anything. */
function Cell({
  state,
  days,
  applicable,
}: {
  state: string;
  days: number | null;
  applicable: boolean;
}) {
  if (state === "missing" && !applicable) {
    return <span title="Not required for this vehicle" className="text-[var(--text-faint)]">·</span>;
  }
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
  const label =
    state === "expired" ? "!" : state === "expiring" ? String(days ?? "") : "✓";
  return (
    <span
      title={
        state === "expired"
          ? `Expired ${Math.abs(days ?? 0)} days ago`
          : state === "expiring"
            ? `${days} days remaining`
            : "Valid"
      }
      className={`mx-auto grid size-6 place-items-center rounded border text-[0.65rem] font-semibold tnum ${tone}`}
    >
      {label}
    </span>
  );
}

export function ComplianceTab({
  rows,
  q,
  lens,
}: {
  rows: Compliance[];
  q?: string;
  lens?: string;
}) {
  // Compliance is judged against what a vehicle needs, not against all eleven
  // types. `missing_any` counts every unfiled type including the ones this
  // vehicle will never need, so using it would put a trailer holding all three
  // of its required papers in the same bucket as a truck with none.
  const fullyCompliant = rows.filter(
    (r) => Number(r.missing_required ?? 0) === 0 && Number(r.expired ?? 0) === 0,
  );
  const missing = rows.filter((r) => Number(r.missing_required ?? 0) > 0);
  const critical = rows.filter((r) => Number(r.expired ?? 0) > 0);

  // Compliance is measured against the documents a vehicle is required to hold,
  // not against all eleven — a trailer never needs a CICPA pass, and scoring it
  // as though it did would make the number meaningless.
  const heldTotal = rows.reduce((a, r) => a + Number(r.held ?? 0), 0);
  const slotTotal = rows.reduce((a, r) => a + Number(r.total ?? 0), 0);
  const score = slotTotal ? (heldTotal / slotTotal) * 100 : 0;

  let shown = rows;
  if (lens === "missing") shown = missing;
  else if (lens === "critical") shown = critical;
  else if (lens === "compliant") shown = fullyCompliant;
  if (q) {
    const needle = q.toLowerCase();
    shown = shown.filter((r) =>
      [r.plate, r.vehicle_code, r.company_vehicle_id, r.make, r.model, r.equipment_type]
        .some((x) => String(x ?? "").toLowerCase().includes(needle)));
  }

  // Per column: how many of the vehicles that need this document hold a live
  // one. The denominator moves per column because not every vehicle needs
  // every permit.
  const columnTotals = DOC_COLUMNS.map((c) => {
    const needs = rows.filter((r) => r.applicable?.[c.code]);
    const has = needs.filter((r) => {
      const s = r.states?.[c.code];
      return s === "valid" || s === "expiring";
    });
    return { has: has.length, of: needs.length };
  });

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Badge tone="neutral">{rows.length} vehicles</Badge>
        <Badge tone="good">{fullyCompliant.length} fully compliant</Badge>
        <Badge tone="warn">{missing.length} missing required</Badge>
        <Badge tone="crit">{critical.length} expired / critical</Badge>
        <span className="ml-auto text-[0.82rem]">
          <span className="font-display text-[1.1rem] font-bold tnum">{pct(score, 0)}</span>
          <span className="ml-1.5 text-[var(--text-faint)]">compliance</span>
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <SearchBox placeholder="Plate, CV ID, make…" />
        <SelectFilter param="lens" allLabel="All vehicles" options={LENS} />
      </div>

      <Reveal delay={0.1}>
        <Card className="mt-3 overflow-hidden">
          {shown.length ? (
            <div className="overflow-x-auto">
              <Table>
                <thead>
                  <tr>
                    <Th>Vehicle</Th>
                    {DOC_COLUMNS.map((c) => (
                      <Th key={c.code} align="center" title={c.label}>{c.short}</Th>
                    ))}
                    <Th align="right">Score</Th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => {
                    const held = Number(r.held ?? 0);
                    const of = Number(r.total ?? DOC_COLUMNS.length);
                    return (
                      <Tr key={r.id}>
                        <Td>
                          <span className="block font-medium">{r.plate}</span>
                          <span className="block font-mono text-[0.7rem] text-[var(--text-faint)]">
                            {r.company_vehicle_id ?? r.vehicle_code}
                            {r.equipment_type ? ` · ${r.equipment_type}` : ""}
                          </span>
                        </Td>
                        {DOC_COLUMNS.map((c) => (
                          <Td key={c.code} align="center">
                            <Cell
                              state={r.states?.[c.code] ?? "missing"}
                              days={r.days_left?.[c.code] ?? null}
                              applicable={Boolean(r.applicable?.[c.code])}
                            />
                          </Td>
                        ))}
                        <Td align="right">
                          <span className={
                            held === of
                              ? "font-medium tnum text-good-500 dark:text-good-300"
                              : held === 0
                                ? "font-medium tnum text-crit-500 dark:text-crit-300"
                                : "font-medium tnum text-[var(--text-soft)]"
                          }>
                            {held}/{of}
                          </span>
                        </Td>
                      </Tr>
                    );
                  })}
                  <tr className="border-t bg-[var(--surface-sunk)]">
                    <Td className="font-semibold">Fleet total</Td>
                    {columnTotals.map((t, i) => (
                      <Td key={DOC_COLUMNS[i].code} align="center" className="tnum text-[0.78rem] font-medium">
                        {t.of ? `${t.has}/${t.of}` : "—"}
                      </Td>
                    ))}
                    <Td align="right" className="font-semibold tnum">
                      {heldTotal}/{slotTotal}
                    </Td>
                  </tr>
                </tbody>
              </Table>
            </div>
          ) : (
            <Empty title="No vehicles match" hint="Every vehicle in this view is accounted for." />
          )}
        </Card>
      </Reveal>

      <p className="mt-3 text-[0.78rem] leading-relaxed text-[var(--text-faint)]">
        A green tick is a document on file and valid. Amber shows the days left
        once it falls inside sixty. Red means it has already lapsed, and a dashed
        square means a required document has never been filed. A faint dot means
        the vehicle does not need that permit, so it is not scored on it — a
        trailer is not marked down for having no CICPA pass, while a truck whose
        CICPA pass has lapsed is.
      </p>
    </>
  );
}
