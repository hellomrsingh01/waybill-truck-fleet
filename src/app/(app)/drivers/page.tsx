import { Users, IdCard, Wrench, Palmtree, ShieldCheck, Building2, Banknote, FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { CreateButton, RowMenu, ActionFormButton } from "@/components/ui/crud";
import { FilterChips, SearchBox, SelectFilter, Tabs, ExportButton } from "@/components/ui/toolbar";
import { EditNumbersButton, EmployeeImportButton, EmployeeTemplateButton, AddPaperButton, ExpiryWindow } from "./employee-tools";
import { EmployeeCompliance } from "./compliance-tab";
import { WorkforceSettings } from "./workforce-settings";
import type { Field } from "@/components/ui/entity-form";
import { driverFields, floatFields, employeeDocumentFields, employeeTrainingFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { DRIVER_STATUS, today } from "@/lib/options";
import { money, initials, fullDate } from "@/lib/format";
import { canWriteOps } from "@/lib/roles";

export const dynamic = "force-dynamic";

const TONE: Record<string, "good" | "warn" | "neutral" | "crit"> = {
  active: "good", inactive: "neutral", on_leave: "warn", terminated: "crit",
};

const STATUS_LABEL = new Map(DRIVER_STATUS.map((o) => [o.value, o.label]));

function tenure(join: string | null) {
  if (!join) return "—";
  const [y, m, d] = join.split("-").map(Number);
  if (!y || !m || !d) return "—";
  const now = new Date();
  let months = (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m);
  if (now.getDate() < d) months -= 1;
  if (months < 0) months = 0;
  return `${(months / 12).toFixed(1)}y`;
}

function keepOption(fields: Field[], name: string, value: string | null) {
  if (!value) return fields;
  return fields.map((f) => {
    if (f.name !== name || f.options?.some((o) => o.value === value)) return f;
    return { ...f, options: [...(f.options ?? []), { value, label: value }] };
  });
}

export default async function EmployeesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; view?: string; q?: string; nationality?: string; status?: string; kind?: string; expiry?: string; days?: string; matrix?: string; who?: string }>;
}) {
  const { tab = "roster", view = "all", q = "", nationality = "", status = "", kind = "all", expiry = "", days = "", matrix = "docs", who = "" } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  const canWrite = canWriteOps(me?.role);
  const section = tab === "documents" || tab === "compliance" || (tab === "settings" && canWrite) ? tab : "roster";
  const [{ data: drivers }, { data: expiries }, { data: recentTrips }, { data: papers }, { data: lists }] =
    await Promise.all([
      supabase.from("drivers").select("*, vehicles(code, plate)").is("deleted_at", null).order("code"),
      supabase.from("document_expiries").select("id, driver_id, state, days_left").not("driver_id", "is", null),
      supabase.from("trips").select("id, trip_no, origin, destination").is("deleted_at", null)
        .order("planned_for", { ascending: false }).limit(60),
      supabase.from("documents").select("*, drivers(full_name, code)").eq("owner_kind", "driver").is("deleted_at", null).order("issued_on", { ascending: false }),
      supabase.from("workforce_lists").select("id, kind, name, column_label, in_compliance, is_active, is_system, sort_order").is("deleted_at", null).order("sort_order"),
    ]);

  const docIssues = new Map<string, number>();
  (expiries ?? []).forEach((d) => {
    if (d.driver_id && (d.state === "expiring" || d.state === "expired"))
      docIssues.set(d.driver_id, (docIssues.get(d.driver_id) ?? 0) + 1);
  });

  const rows = drivers ?? [];
  const active = rows.filter((d) => d.status === "active").length;
  const onLeave = rows.filter((d) => d.status === "on_leave").length;
  const withIssues = rows.filter((d) => (docIssues.get(d.id) ?? 0) > 0).length;
  const compliance = rows.length ? Math.round(((rows.length - withIssues) / rows.length) * 100) : 100;

  const nationalities = [...new Set(rows.map((d) => d.nationality).filter((n): n is string => !!n))].sort();
  const mix = nationalities.map((name) => ({
    name,
    count: rows.filter((d) => d.nationality === name).length,
  }));

  const needle = q.trim().toLowerCase();
  const shown = rows.filter((d) => {
    if (view === "leave" && d.status !== "on_leave") return false;
    if (view === "docs" && !(docIssues.get(d.id) ?? 0)) return false;
    if (view === "operator" || view === "mechanic" || view === "admin") return false;
    if (nationality && d.nationality !== nationality) return false;
    if (status && d.status !== status) return false;
    if (!needle) return true;
    return [d.full_name, d.code, d.phone].some((v) => String(v ?? "").toLowerCase().includes(needle));
  });

  const driverOpts = toOptions(rows, (d) => `${d.code} · ${d.full_name}`);
  const tripOpts = toOptions(recentTrips, (t) => `${t.trip_no} · ${t.origin} → ${t.destination}`);
  const fields = driverFields();
  const cashFields = floatFields(driverOpts, tripOpts);
  const catalogue = lists ?? [];
  const choices = (kind: string) => catalogue
    .filter((r) => r.kind === kind && r.is_active)
    .map((r) => ({ value: r.name, label: r.name }));
  const matrixCols = (kind: string) => catalogue
    .filter((r) => r.kind === kind && r.is_active && r.in_compliance)
    .map((r) => ({ key: r.name, short: r.column_label || r.name, label: r.name }));
  const docForm = employeeDocumentFields(driverOpts, choices("doc_type"));
  const trainingForm = employeeTrainingFields(driverOpts, choices("training_type"), choices("training_category"));
  const headcount = `${rows.length} ${rows.length === 1 ? "employee" : "employees"}`;
  const stateOf = new Map((expiries ?? []).filter((e) => e.id).map((e) => [e.id as string, e]));
  const within = expiry === "month" ? 30 : expiry === "custom" ? Number(days) : 0;
  const paperNeedle = q.trim().toLowerCase();
  const paperRows = (papers ?? []).filter((p) => {
    const category = p.category === "training" ? "training" : "general";
    if (kind === "general" || kind === "training") {
      if (category !== kind) return false;
    }
    const paper = stateOf.get(p.id);
    if (expiry === "expired" && paper?.state !== "expired") return false;
    if (expiry === "month" || expiry === "custom") {
      const left = paper?.days_left;
      if (!Number.isFinite(within) || within <= 0 || left == null || left < 0 || left > within) return false;
    }
    if (!paperNeedle) return true;
    const person = p.drivers as { full_name: string; code: string } | null;
    return [p.title, p.doc_type, p.training_category, person?.full_name, person?.code].some((v) => String(v ?? "").toLowerCase().includes(paperNeedle));
  });

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="HR · Workforce"
        title="Employees"
        subtitle={headcount}
        action={section === "documents" ? (
          canWrite ? <AddPaperButton documentFields={docForm} trainingFields={trainingForm} /> : undefined
        ) : (
          <>
            <ExportButton
              rows={rows.map((d) => ({
                employee_number: d.code,
                full_name: d.full_name,
                mobile: d.phone,
                nationality: d.nationality,
                status: d.status,
                licence_number: d.licence_no,
                joined_on: d.join_date,
                base_salary: d.base_salary,
              }))}
              filename="employees"
            />
            {canWrite ? (
            <>
            <EmployeeTemplateButton />
            <EmployeeImportButton />
            <EditNumbersButton people={rows.map((d) => ({ id: d.id, name: d.full_name, code: d.code }))} />
            <ActionFormButton table="driver_float" label="Cash movement" icon={<Banknote className="size-3.5" />}
              title="Record a cash movement"
              description="Advances raise what a driver is holding; returns and approved spending bring it back down."
              fields={cashFields} defaults={{ kind: "advance", occurred_on: today() }} size="md" />
            <CreateButton table="drivers" label="Add employee" title="New employee"
              submitLabel="Create employee" fields={fields}
              defaults={{ status: "active", language: "en" }} />
            </>
            ) : null}
          </>
        )}
      />

      <Tabs
        options={[
          { key: "roster", label: "Roster", count: rows.length },
          { key: "documents", label: "Documents" },
          { key: "compliance", label: "Compliance" },
          ...(canWrite ? [{ key: "settings", label: "Settings" }] : []),
        ]}
      />

      {section === "documents" ? (
        <Card className="mt-4 overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 px-5 py-3">
            <SearchBox placeholder="Search by employee, type, or name…" />
            <FilterChips
              param="kind"
              options={[
                { key: "all", label: "All" },
                { key: "general", label: "General" },
                { key: "training", label: "Training" },
              ]}
            />
            <ExpiryWindow />
            <span className="ml-auto text-[0.8rem] text-[var(--text-faint)]">{paperRows.length} records</span>
          </div>
          {paperRows.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Employee</Th>
                  <Th>Doc / training</Th>
                  <Th>Type</Th>
                  <Th>Category</Th>
                  <Th>Date</Th>
                  <Th>Expiry</Th>
                  <Th align="right">Cost</Th>
                  {canWrite ? <Th align="right"></Th> : null}
                </tr>
              </thead>
              <tbody>
                {paperRows.map((p) => {
                  const person = p.drivers as { full_name: string; code: string } | null;
                  const training = p.category === "training";
                  const form = training ? trainingForm : docForm;
                  return (
                    <Tr key={p.id}>
                      <Td>
                        <span className="block text-[0.85rem] font-medium">{person?.full_name ?? "—"}</span>
                        <span className="block font-mono text-[0.72rem] text-[var(--text-faint)]">{person?.code}</span>
                      </Td>
                      <Td className="text-[0.85rem]">{p.title || p.number || p.doc_type}</Td>
                      <Td className="text-[0.84rem]">
                        <span className="block">{p.doc_type}</span>
                        {p.training_category ? (
                          <span className="block text-[0.72rem] text-[var(--text-faint)]">{p.training_category}</span>
                        ) : null}
                      </Td>
                      <Td><Badge tone={training ? "neutral" : "good"}>{training ? "Training" : "General"}</Badge></Td>
                      <Td className="text-[0.84rem]">{fullDate(p.issued_on)}</Td>
                      <Td className="text-[0.84rem]">{fullDate(p.expires_on)}</Td>
                      <Td align="right">{p.renewal_cost == null ? "—" : money(p.renewal_cost)}</Td>
                      {canWrite ? (
                      <Td align="right">
                        <RowMenu
                          table="documents"
                          id={p.id}
                          subject={p.title || p.doc_type}
                          voidLabel="Void record"
                          fields={keepOption(keepOption(form, "doc_type", p.doc_type), "training_category", p.training_category)}
                          initial={{
                            owner_kind: "driver",
                            category: training ? "training" : "general",
                            driver_id: p.driver_id ?? "",
                            title: p.title ?? "",
                            doc_type: p.doc_type,
                            number: p.number ?? "",
                            issued_on: p.issued_on ?? "",
                            expires_on: p.expires_on ?? "",
                            issuing_authority: p.issuing_authority ?? "",
                            notes: p.notes ?? "",
                            file_path: p.file_path ?? "",
                            training_category: p.training_category ?? "",
                            renewal_cost: p.renewal_cost ?? "",
                          }}
                        />
                      </Td>
                      ) : null}
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          ) : (
            <Empty icon={<FileText className="size-6" />} title="No documents found" hint="Add a document or a training record and it stays on this list." />
          )}
        </Card>
      ) : section === "compliance" ? (
        <EmployeeCompliance
          people={rows.map((d) => ({ id: d.id, name: d.full_name, code: d.code }))}
          papers={(papers ?? []).map((p) => ({
            driver_id: p.driver_id,
            category: p.category,
            doc_type: p.doc_type,
            training_category: p.training_category,
            expires_on: p.expires_on,
            state: stateOf.get(p.id)?.state ?? null,
            days_left: stateOf.get(p.id)?.days_left ?? null,
          }))}
          docColumns={matrixCols("doc_type")}
          trainingColumns={matrixCols("training_category")}
          q={q}
          who={who}
          matrix={matrix}
        />
      ) : section === "settings" ? (
        <WorkforceSettings rows={catalogue} />
      ) : null}

      {section === "roster" ? (
      <>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatTile label="Headcount" value={rows.length} format="int" hint={`${active} active`} icon={<Users className="size-4" />} />
        <StatTile label="Drivers" value={rows.length} format="int" hint="on the roster" icon={<IdCard className="size-4" />} delay={0.04} />
        <StatTile label="Mechanics" value={0} format="int" hint="workshop staff" icon={<Wrench className="size-4" />} delay={0.08} />
        <StatTile label="On leave" value={onLeave} format="int" hint="off the road" tone={onLeave ? "warn" : "neutral"} icon={<Palmtree className="size-4" />} delay={0.12} />
        <StatTile label="Doc compliance" value={compliance} format="pct" hint={`${withIssues} need renewal`} tone={withIssues ? "warn" : "good"} icon={<ShieldCheck className="size-4" />} delay={0.16} />
        <StatTile label="Departments" value={0} format="int" hint="active groups" icon={<Building2 className="size-4" />} delay={0.2} />
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader title="Headcount by department" action={<span className="text-[0.75rem] text-[var(--text-faint)]">{rows.length} total</span>} />
          <p className="px-5 py-10 text-center text-[0.85rem] text-[var(--text-faint)]">No departments on the roster yet.</p>
        </Card>
        <Card>
          <CardHeader title="Nationality mix" action={<span className="text-[0.75rem] text-[var(--text-faint)]">{mix.length} {mix.length === 1 ? "group" : "groups"}</span>} />
          {mix.length ? (
            <ul className="divide-y">
              {mix.map((n) => (
                <li key={n.name} className="flex items-center justify-between px-5 py-3">
                  <span className="text-[0.85rem]">{n.name}</span>
                  <span className="tnum text-[0.85rem] font-medium">{n.count}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-[0.85rem] text-[var(--text-faint)]">No nationality recorded yet.</p>
          )}
        </Card>
      </div>

      <Reveal delay={0.15}>
        <Card className="mt-4 overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
            <FilterChips
              options={[
                { key: "all", label: "All", count: rows.length },
                { key: "driver", label: "Drivers", count: rows.length },
                { key: "operator", label: "Operators", count: 0 },
                { key: "mechanic", label: "Mechanics", count: 0 },
                { key: "admin", label: "Admin", count: 0 },
                { key: "leave", label: "On leave", count: onLeave },
                { key: "docs", label: "Doc issues", count: withIssues },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 px-5 py-3">
            <SearchBox placeholder="Search name, employee number…" />
            <SelectFilter
              param="nationality"
              allLabel="Nationality"
              width="10rem"
              options={nationalities.map((n) => ({ value: n, label: n }))}
            />
            <SelectFilter param="status" allLabel="Status" width="9rem" options={DRIVER_STATUS} />
          </div>
          <Table>
            <thead>
              <tr>
                <Th>Employee</Th>
                <Th>Role</Th>
                <Th>Nationality</Th>
                <Th>Status</Th>
                <Th>Tenure</Th>
                <Th>Assignment</Th>
                <Th>Compliance</Th>
                <Th align="right">Salary / mo</Th>
                {canWrite ? <Th align="right"></Th> : null}
              </tr>
            </thead>
            <tbody>
              {shown.map((d) => {
                const issues = docIssues.get(d.id) ?? 0;
                const truck = d.vehicles as { code: string; plate: string } | null;
                return (
                  <Tr key={d.id}>
                    <Td>
                      <span className="flex items-center gap-2.5">
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-600 text-[0.7rem] font-semibold text-white">
                          {initials(d.full_name)}
                        </span>
                        <span>
                          <span className="block text-[0.86rem] font-medium">{d.full_name}</span>
                          <span className="block font-mono text-[0.72rem] text-[var(--text-faint)]">{d.code}</span>
                        </span>
                      </span>
                    </Td>
                    <Td className="text-[0.84rem]">Driver</Td>
                    <Td>{d.nationality ? <Badge tone="neutral">{d.nationality}</Badge> : "—"}</Td>
                    <Td><Badge tone={TONE[d.status] ?? "neutral"} dot={d.status === "active"}>{STATUS_LABEL.get(d.status) ?? d.status}</Badge></Td>
                    <Td className="tnum text-[0.84rem]">{tenure(d.join_date)}</Td>
                    <Td className="text-[0.84rem]">{truck ? `${truck.code} · ${truck.plate}` : "Unassigned"}</Td>
                    <Td>
                      {issues ? <Badge tone="crit">{issues} expiring</Badge> : <Badge tone="good">All valid</Badge>}
                    </Td>
                    <Td align="right">{money(d.base_salary)}</Td>
                    {canWrite ? (
                    <Td align="right">
                      <RowMenu
                        table="drivers"
                        id={d.id}
                        subject={d.full_name}
                        voidLabel="Mark as left"
                        fields={fields}
                        initial={{
                          code: d.code, full_name: d.full_name, full_name_ar: d.full_name_ar ?? "",
                          date_of_birth: d.date_of_birth ?? "", nationality: d.nationality ?? "",
                          position: d.position ?? "", status: d.status, join_date: d.join_date ?? "",
                          employee_type: d.employee_type ?? "", classification: d.classification ?? "",
                          visa_designation: d.visa_designation ?? "", sponsor_entity: d.sponsor_entity ?? "",
                          emirates_id: d.emirates_id ?? "", emirates_id_expires: d.emirates_id_expires ?? "",
                          visa_number: d.visa_number ?? "", visa_status: d.visa_status ?? "",
                          visa_expires: d.visa_expires ?? "", passport_number: d.passport_number ?? "",
                          passport_expires: d.passport_expires ?? "", insurance_type: d.insurance_type ?? "",
                          insurance_expires: d.insurance_expires ?? "",
                          work_permit_status: d.work_permit_status ?? "",
                          accommodation_provided: d.accommodation_provided,
                        }}
                      />
                    </Td>
                    ) : null}
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      </Reveal>
      </>
      ) : null}
    </div>
  );
}
