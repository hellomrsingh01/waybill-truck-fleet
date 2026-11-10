import { shortDate } from "@/lib/format";
import type { FormValues } from "@/components/ui/entity-form";

export const CHANGE_LABELS: Record<string, string> = {
  planned_for: "Date",
  customer_id: "Customer",
  cargo_type: "Cargo",
  origin: "Load at",
  destination: "Deliver to",
  distance_km: "Distance",
  weight_tons: "Weight",
  vehicle_id: "Truck",
  trailer_id: "Trailer",
  seal_no: "Seal",
  notes: "Notes",
};

export function reviewLines(
  current: Record<string, unknown> | null | undefined,
  proposed: Record<string, unknown> | null,
  names: {
    customer?: (id: string) => string | undefined;
    vehicle?: (id: string) => string | undefined;
  },
): { label: string; from: string; to: string }[] {
  if (!proposed) return [];
  return Object.keys(CHANGE_LABELS)
    .filter((key) => key in proposed)
    .map((key) => ({
      label: CHANGE_LABELS[key],
      from: shown(key, current?.[key], names),
      to: shown(key, proposed[key], names),
    }))
    .filter((line) => line.from !== line.to);
}

function shown(
  key: string,
  value: unknown,
  names: { customer?: (id: string) => string | undefined; vehicle?: (id: string) => string | undefined },
) {
  if (value === null || value === undefined || value === "") return "—";
  const text = String(value);
  if (key === "customer_id") return names.customer?.(text) ?? "—";
  if (key === "vehicle_id" || key === "trailer_id") return names.vehicle?.(text) ?? "—";
  if (key === "planned_for") return shortDate(text);
  return text;
}

/** Pending proposal laid over the live row, so a later edit keeps the earlier one. */
export function overlayProposal(live: FormValues, proposed: Record<string, unknown> | null): FormValues {
  if (!proposed) return live;
  const next: FormValues = { ...live };
  for (const key of Object.keys(CHANGE_LABELS)) {
    if (!(key in proposed)) continue;
    const value = proposed[key];
    next[key] = value === null || value === undefined
      ? ""
      : typeof value === "number" || typeof value === "boolean"
        ? value
        : String(value);
  }
  return next;
}
