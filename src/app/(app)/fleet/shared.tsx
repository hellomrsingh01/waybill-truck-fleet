import { Badge, type Tone } from "@/components/ui/primitives";
import { shortDate } from "@/lib/format";

/** Every vehicle status, and how alarming it is. `document_expiry` reads as
 *  critical rather than merely warning: a truck whose papers have lapsed is
 *  not allowed on the road, which is a harder stop than a truck in the
 *  workshop. */
export const STATUS_TONE: Record<string, Tone> = {
  available: "good",
  on_trip: "brand",
  idle: "neutral",
  workshop: "warn",
  breakdown: "crit",
  document_expiry: "crit",
  out_of_service: "crit",
  returned: "neutral",
  inactive: "neutral",
  sold: "neutral",
};

export const STATUS_LABEL: Record<string, string> = {
  available: "Available",
  on_trip: "On trip",
  idle: "Idle",
  workshop: "In maintenance",
  breakdown: "Breakdown",
  document_expiry: "Document expiry",
  out_of_service: "Out of service",
  returned: "Returned",
  inactive: "Inactive",
  sold: "Sold",
};

export function StatusPill({ status }: { status: string | null }) {
  const s = status ?? "idle";
  return (
    <Badge tone={STATUS_TONE[s] ?? "neutral"} dot={s === "on_trip"}>
      {STATUS_LABEL[s] ?? s.replace(/_/g, " ")}
    </Badge>
  );
}

/** Short codes for the eleven document types, matching `vehicle_doc_types`. */
export const DOC_COLUMNS = [
  { code: "registration", short: "REG", label: "Registration" },
  { code: "insurance", short: "INS", label: "Insurance" },
  { code: "inspection", short: "INSP", label: "Inspection" },
  { code: "certification", short: "CERT", label: "Certification" },
  { code: "cicpa", short: "CICPA", label: "CICPA pass" },
  { code: "gate_pass", short: "GATE", label: "Gate pass" },
  { code: "zii", short: "ZII", label: "ZII permit" },
  { code: "spark_arrestor", short: "SPARK", label: "Spark arrestor" },
  { code: "valve", short: "VALVE", label: "Valve certificate" },
  { code: "ivms", short: "IVMS", label: "IVMS" },
  { code: "safety_contract", short: "S.CON", label: "Safety contract" },
] as const;

export const DOC_SHORT: Record<string, string> = Object.fromEntries(
  DOC_COLUMNS.map((c) => [c.code, c.short]),
);

/** How a document's remaining life reads in a table cell: the date, and under
 *  it the number that decides whether anyone has to act this week. */
export function ExpiryCell({
  date,
  days,
}: {
  date: string | null;
  days: number | null;
}) {
  if (!date) return <span className="text-[var(--text-faint)]">—</span>;
  const d = days ?? 0;
  const tone =
    d < 0
      ? "text-crit-600 dark:text-crit-300"
      : d <= 30
        ? "text-crit-600 dark:text-crit-300"
        : d <= 60
          ? "text-warn-600 dark:text-warn-300"
          : "text-[var(--text-faint)]";
  return (
    <>
      <span className="block text-[0.82rem]">{shortDate(date)}</span>
      <span className={`block text-[0.7rem] font-medium ${tone}`}>
        {d < 0 ? `expired ${Math.abs(d)}d ago` : `${d}d remaining`}
      </span>
    </>
  );
}
