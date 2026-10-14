import type { Option } from "@/components/ui/entity-form";

/** Turn query rows into <select> options. */
export function toOptions<T extends { id: string }>(
  rows: T[] | null | undefined,
  label: (row: T) => string,
): Option[] {
  return (rows ?? []).map((r) => ({ value: r.id, label: label(r) }));
}
