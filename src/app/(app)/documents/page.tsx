import { FileText, ShieldAlert, ShieldX, ShieldCheck, Ban } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { CreateButton, RowMenu } from "@/components/ui/crud";
import { FilterChips, SearchBox, ExportButton } from "@/components/ui/toolbar";
import { documentFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { fullDate, num } from "@/lib/format";
import { canWriteOps, isMechanic } from "@/lib/roles";

export const dynamic = "force-dynamic";

export default async function DocumentsPage({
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
  const mechanic = isMechanic(me?.role);
  const canWrite = canWriteOps(me?.role);

  const [{ data: docs }, { data: expiries }, { data: drivers }, { data: vehicles }] =
    await Promise.all([
      supabase.from("documents").select("*").is("deleted_at", null).order("expires_on"),
      supabase.from("document_expiries").select("*"),
      supabase.from("drivers").select("id, code, full_name").is("deleted_at", null).order("code"),
      supabase.from("vehicles").select("id, code, plate").is("deleted_at", null).order("code"),
    ]);

  const stateOf = new Map((expiries ?? []).map((e) => [e.id, e]));
  const all = (docs ?? []).filter((d) => !mechanic || d.owner_kind === "vehicle");
  const counts = {
    all: all.length,
    expired: all.filter((d) => stateOf.get(d.id)?.state === "expired").length,
    expiring: all.filter((d) => stateOf.get(d.id)?.state === "expiring").length,
  };

  let rows = all;
  if (view === "expired") rows = all.filter((d) => stateOf.get(d.id)?.state === "expired");
  else if (view === "expiring") rows = all.filter((d) => stateOf.get(d.id)?.state === "expiring");
  if (q) {
    const needle = q.toLowerCase();
    rows = rows.filter((d) =>
      [d.doc_type, d.number, d.issuing_authority, stateOf.get(d.id)?.subject]
        .some((x) => String(x ?? "").toLowerCase().includes(needle)));
  }

  const driverOpts = toOptions(drivers, (d) => `${d.code} · ${d.full_name}`);
  const vehicleOpts = toOptions(vehicles, (v) => `${v.code} · ${v.plate}`);
  const fields = documentFields(driverOpts, vehicleOpts, mechanic ? "vehicle" : "all");
  const renewalCost = all.reduce((a, d) => a + Number(d.renewal_cost ?? 0), 0);
  const csv = rows.map((d) => ({
    doc_type: d.doc_type, number: d.number, belongs_to: stateOf.get(d.id)?.subject ?? "",
    owner_kind: d.owner_kind, issued_on: d.issued_on, expires_on: d.expires_on,
    state: stateOf.get(d.id)?.state ?? "", days_left: stateOf.get(d.id)?.days_left ?? "",
  }));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Governance"
        title="Documents"
        subtitle={mechanic
          ? "Registrations, insurance and site papers for the trucks. An expired document blocks dispatch."
          : "One register for visas, licences, registrations, insurance and permits. An expired document blocks dispatch — the rule stops the mistake rather than reporting it after a checkpoint has."}
        action={
          <>
            <ExportButton rows={csv} filename="documents" />
            {canWrite ? (
            <CreateButton table="documents" label="Add document" fields={fields}
              defaults={{ owner_kind: mechanic ? "vehicle" : "driver" }} />
            ) : null}
          </>
        }
      />

      <div className={`grid grid-cols-2 gap-3 ${mechanic ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
        <StatTile label="On file" value={all.length} format="int" icon={<FileText className="size-4" />} />
        <StatTile label="Expired" value={counts.expired} format="int" tone={counts.expired ? "crit" : "good"} icon={<ShieldX className="size-4" />} delay={0.05} />
        <StatTile label="Expiring within 60 days" value={counts.expiring} format="int" tone={counts.expiring ? "warn" : "good"} icon={<ShieldAlert className="size-4" />} delay={0.1} />
        {mechanic ? null : (
        <StatTile label="Renewal cost on record" value={renewalCost} format="money" icon={<ShieldCheck className="size-4" />} delay={0.15} />
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <FilterChips options={[
          { key: "all", label: "All", count: counts.all },
          { key: "expired", label: "Expired", count: counts.expired },
          { key: "expiring", label: "Expiring", count: counts.expiring },
        ]} />
        <SearchBox placeholder="Search documents…" />
      </div>

      <Reveal delay={0.2}>
        <Card className="mt-3 overflow-hidden">
          {rows.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Document</Th><Th>Belongs to</Th><Th>Issued by</Th>
                  <Th align="right">Issued</Th><Th align="right">Expires</Th>
                  <Th align="right">Days</Th><Th>State</Th>
                  {canWrite ? <Th align="right"></Th> : null}
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => {
                  const st = stateOf.get(d.id);
                  return (
                    <Tr key={d.id}>
                      <Td>
                        <span className="block text-[0.86rem] font-medium">{d.doc_type}</span>
                        <span className="block font-mono text-[0.72rem] text-[var(--text-faint)]">{d.number}</span>
                      </Td>
                      <Td className="text-[0.85rem]">
                        {st?.subject ?? "The company"}
                        <span className="block text-[0.72rem] text-[var(--text-faint)]">{d.owner_kind}</span>
                      </Td>
                      <Td className="text-[0.82rem] text-[var(--text-soft)]">{d.issuing_authority ?? "—"}</Td>
                      <Td align="right" className="text-[0.82rem]">{fullDate(d.issued_on)}</Td>
                      <Td align="right" className="text-[0.82rem]">{fullDate(d.expires_on)}</Td>
                      <Td align="right" className="tnum">
                        {st?.days_left === null || st?.days_left === undefined
                          ? "—"
                          : Number(st.days_left) < 0
                            ? `${Math.abs(Number(st.days_left))} over`
                            : num(st.days_left)}
                      </Td>
                      <Td>
                        {st?.state === "expired" ? (
                          <Badge tone="crit"><Ban className="size-3" /> Blocks dispatch</Badge>
                        ) : st?.state === "expiring" ? (
                          <Badge tone="warn">Expiring</Badge>
                        ) : (
                          <Badge tone="good">Valid</Badge>
                        )}
                      </Td>
                      {canWrite ? (
                      <Td align="right">
                        <RowMenu table="documents" id={d.id} subject={`${d.doc_type} ${d.number ?? ""}`}
                          voidLabel="Remove document" fields={fields}
                          initial={{
                            owner_kind: d.owner_kind, driver_id: d.driver_id ?? "",
                            vehicle_id: d.vehicle_id ?? "", doc_type: d.doc_type,
                            number: d.number ?? "", issuing_authority: d.issuing_authority ?? "",
                            issued_on: d.issued_on ?? "", expires_on: d.expires_on ?? "",
                            renewal_cost: d.renewal_cost ?? "", file_path: d.file_path ?? "",
                            notes: d.notes ?? "",
                          }} />
                      </Td>
                      ) : null}
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          ) : <Empty title="No documents match" />}
        </Card>
      </Reveal>
    </div>
  );
}
