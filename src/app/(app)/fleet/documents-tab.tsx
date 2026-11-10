import { Card, Table, Th, Td, Tr, Empty, Badge } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/stat";
import { RowMenu } from "@/components/ui/crud";
import { FilterChips, SearchBox, SelectFilter, Pagination } from "@/components/ui/toolbar";
import { documentFields } from "@/lib/forms";
import type { Option } from "@/components/ui/entity-form";
import { dateWithYear } from "@/lib/format";
import { ExpiryCell } from "./shared";

const PAGE_SIZE = 25;

export type Doc = Record<string, string | number | null>;

/** The type chips. `Other` catches anything the eleven scored types do not
 *  cover, so an unusual permit is still visible rather than silently filed
 *  under nothing. */
const TYPES = [
  { key: "all", label: "All", codes: null },
  { key: "registration", label: "Registration", codes: ["registration"] },
  { key: "insurance", label: "Insurance", codes: ["insurance"] },
  { key: "inspection", label: "Inspection", codes: ["inspection"] },
  { key: "certification", label: "Certification", codes: ["certification"] },
  { key: "cicpa", label: "CICPA", codes: ["cicpa"] },
  { key: "gate_pass", label: "Gate pass", codes: ["gate_pass"] },
  { key: "site", label: "Site permits", codes: ["zii", "spark_arrestor", "valve", "ivms", "safety_contract"] },
  { key: "other", label: "Other", codes: [] },
] as const;

const EXPIRY_VIEWS: Option[] = [
  { value: "expired", label: "Expired" },
  { value: "30", label: "Within 30 days" },
  { value: "60", label: "Within 60 days" },
  { value: "90", label: "Within 90 days" },
  { value: "valid", label: "Valid beyond 90 days" },
];

export function DocumentsTab({
  docs,
  drivers,
  vehicles,
  type,
  q,
  expiry,
  page,
  canWrite = true,
}: {
  docs: Doc[];
  drivers: Option[];
  vehicles: Option[];
  type: string;
  q?: string;
  expiry?: string;
  page: number;
  canWrite?: boolean;
}) {
  const matches = (d: Doc, key: string) => {
    const spec = TYPES.find((t) => t.key === key) ?? TYPES[0];
    if (spec.codes === null) return true;
    if (spec.codes.length === 0) return d.code === null;
    return spec.codes.includes(d.code as never);
  };

  const counts = Object.fromEntries(
    TYPES.map((t) => [t.key, docs.filter((d) => matches(d, t.key)).length]),
  ) as Record<string, number>;

  let rows = docs.filter((d) => matches(d, type));
  if (expiry) {
    rows = rows.filter((d) => {
      const days = d.days_left === null ? null : Number(d.days_left);
      if (days === null) return expiry === "valid";
      if (expiry === "expired") return days < 0;
      if (expiry === "valid") return days > 90;
      return days >= 0 && days <= Number(expiry);
    });
  }
  if (q) {
    const needle = q.toLowerCase();
    rows = rows.filter((d) =>
      [d.plate, d.doc_type, d.number, d.issuing_authority, d.vehicle_code]
        .some((x) => String(x ?? "").toLowerCase().includes(needle)));
  }

  const total = rows.length;
  const start = (page - 1) * PAGE_SIZE;
  const shown = rows.slice(start, start + PAGE_SIZE);
  const fields = documentFields(drivers, vehicles, "vehicle");

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <FilterChips param="type" options={TYPES.map((t) => ({ key: t.key, label: t.label, count: counts[t.key] }))} />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <SearchBox placeholder="Plate, type, number…" />
        <SelectFilter param="expiry" allLabel="All expiry" options={EXPIRY_VIEWS} />
        <span className="ml-auto text-[0.8rem] text-[var(--text-faint)]">
          <span className="tnum font-medium text-[var(--text-soft)]">{total}</span> records
        </span>
      </div>

      <Reveal delay={0.1}>
        <Card className="mt-3 overflow-hidden">
          {shown.length ? (
            <>
              <Table>
                <thead>
                  <tr>
                    <Th>Vehicle</Th>
                    <Th>Type</Th>
                    <Th>Number</Th>
                    <Th>Issued by</Th>
                    <Th align="right">Issue date</Th>
                    <Th align="right">Expiry</Th>
                    {canWrite ? <Th align="right"></Th> : null}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((d) => (
                    <Tr key={String(d.id)}>
                      <Td>
                        <span className="block font-medium">{d.plate}</span>
                        <span className="block font-mono text-[0.7rem] text-[var(--text-faint)]">
                          {d.company_vehicle_id ?? d.vehicle_code}
                        </span>
                      </Td>
                      <Td className="text-[0.84rem]">
                        {d.doc_type}
                        {d.code === null ? (
                          <Badge tone="neutral" className="ml-1.5">unscored</Badge>
                        ) : null}
                      </Td>
                      <Td className="font-mono text-[0.78rem]">{d.number ?? "—"}</Td>
                      <Td className="text-[0.82rem] text-[var(--text-soft)]">{d.issuing_authority ?? "—"}</Td>
                      <Td align="right" className="text-[0.82rem]">{dateWithYear(d.issued_on as string | null)}</Td>
                      <Td align="right">
                        <ExpiryCell
                          date={d.expires_on as string | null}
                          days={d.days_left === null ? null : Number(d.days_left)}
                        />
                      </Td>
                      {canWrite ? (
                      <Td align="right">
                        <RowMenu
                          table="documents"
                          id={String(d.id)}
                          subject={`${d.doc_type} · ${d.plate}`}
                          voidLabel="Void document"
                          fields={fields}
                          initial={{
                            owner_kind: "vehicle", vehicle_id: d.vehicle_id,
                            doc_type: d.doc_type, number: d.number ?? "",
                            issuing_authority: d.issuing_authority ?? "",
                            issued_on: d.issued_on ?? "", expires_on: d.expires_on ?? "",
                            renewal_cost: d.renewal_cost ?? "", file_path: d.file_path ?? "",
                            notes: d.notes ?? "",
                          }}
                        />
                      </Td>
                      ) : null}
                    </Tr>
                  ))}
                </tbody>
              </Table>
              <Pagination page={page} pageSize={PAGE_SIZE} total={total} noun="documents" />
            </>
          ) : (
            <Empty
              title="No documents match"
              hint="Vehicle papers live here. Driver visas and licences are on the drivers page."
            />
          )}
        </Card>
      </Reveal>
    </>
  );
}
