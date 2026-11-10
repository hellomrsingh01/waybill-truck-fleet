import { Briefcase, Banknote, Calendar, CircleCheck, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Table, Th, Td, Tr, Badge, PageHeader } from "@/components/ui/primitives";
import { StatTile } from "@/components/ui/stat";
import { CreateButton, RowMenu } from "@/components/ui/crud";
import { SearchBox, SelectFilter, ExportButton } from "@/components/ui/toolbar";
import { projectFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { PROJECT_STATUS } from "@/lib/options";
import { fullDate, money } from "@/lib/format";
import { canWriteOps } from "@/lib/roles";

export const dynamic = "force-dynamic";

const STATUS = new Map(PROJECT_STATUS.map((o) => [o.value, o.label]));
const TONE = { planning: "warn", active: "good", on_hold: "warn", completed: "neutral", cancelled: "crit" } as const;

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const { q = "", status = "" } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  const canWrite = canWriteOps(me?.role);
  const [{ data: projects }, { data: customers }] = await Promise.all([
    supabase.from("projects").select("*, customers(name, code)").is("deleted_at", null).order("code"),
    supabase.from("customers").select("id, code, name").is("deleted_at", null).order("name"),
  ]);

  const rows = projects ?? [];
  const needle = q.trim().toLowerCase();
  const shown = rows.filter((p) => {
    if (status && p.status !== status) return false;
    if (!needle) return true;
    return [p.code, p.name, p.location, p.supervisor, p.customers?.name, p.customers?.code]
      .some((v) => String(v ?? "").toLowerCase().includes(needle));
  });

  const active = rows.filter((p) => p.status === "active").length;
  const planning = rows.filter((p) => p.status === "planning").length;
  const completed = rows.filter((p) => p.status === "completed").length;
  const value = rows.reduce((sum, p) => sum + Number(p.contract_value), 0);
  const fields = projectFields(toOptions(customers, (c) => `${c.code} · ${c.name}`));
  const csv = shown.map((p) => ({
    code: p.code,
    name: p.name,
    supervisor: p.supervisor ?? "",
    client: p.customers?.name ?? "",
    location: p.location ?? "",
    value: p.contract_value,
    billing: p.billing_type,
    start: p.starts_on ?? "",
    end: p.ends_on ?? "",
    status: STATUS.get(p.status) ?? p.status,
  }));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Finance · Accounting"
        title="Projects"
        subtitle="Track contracts, locations, and project progress"
        action={canWrite ? (
          <CreateButton
            table="projects"
            label="New project"
            title="New Project"
            submitLabel="Create Project"
            fields={fields}
            defaults={{ status: "planning" }}
            icon={<Briefcase className="size-4" />}
            look="plain"
          />
        ) : undefined}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Active projects" value={active} format="int" tone="good" icon={<Briefcase className="size-4" />} />
        <StatTile label="Total value" value={value} format="money" icon={<Banknote className="size-4" />} delay={0.04} />
        <StatTile label="Planning" value={planning} format="int" tone="warn" icon={<Calendar className="size-4" />} delay={0.08} />
        <StatTile label="Completed" value={completed} format="int" icon={<CircleCheck className="size-4" />} delay={0.12} />
      </div>

      <Card className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
          <SearchBox placeholder="Search by code, name, location, or supervisor…" />
          <div className="flex items-center gap-2">
            <SelectFilter param="status" allLabel="All status" options={PROJECT_STATUS} />
            <ExportButton rows={csv} filename="projects" />
          </div>
        </div>
        <Table>
          <thead>
            <tr>
              <Th>Project</Th>
              <Th>Client</Th>
              <Th>Location</Th>
              <Th align="right">Value</Th>
              <Th>Timeline</Th>
              <Th>Status</Th>
              {canWrite ? <Th align="right">Actions</Th> : null}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr>
                <td colSpan={canWrite ? 7 : 6} className="px-4 py-16 text-center text-[0.875rem] text-[var(--text-soft)]">
                  No projects found
                </td>
              </tr>
            ) : shown.map((p) => (
              <Tr key={p.id}>
                <Td>
                  <span className="block font-medium">{p.name}</span>
                  <span className="block font-mono text-[0.72rem] text-[var(--text-faint)]">{p.code}</span>
                  {p.supervisor ? <span className="block text-[0.72rem] text-[var(--text-soft)]">{p.supervisor}</span> : null}
                </Td>
                <Td>
                  <span className="block">{p.customers?.name ?? "—"}</span>
                  {p.customers?.code ? <span className="block font-mono text-[0.72rem] text-[var(--text-faint)]">{p.customers.code}</span> : null}
                </Td>
                <Td>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-3.5 shrink-0 text-[var(--text-faint)]" />
                    {p.location || "—"}
                  </span>
                </Td>
                <Td align="right">
                  <span className="block tnum">{money(p.contract_value)}</span>
                  <span className="block text-[0.72rem] text-[var(--text-faint)]">{p.billing_type ?? "—"}</span>
                </Td>
                <Td>
                  <span className="block text-[0.8rem]">Start: {p.starts_on ? fullDate(p.starts_on) : "—"}</span>
                  <span className="block text-[0.8rem] text-[var(--text-soft)]">End: {p.ends_on ? fullDate(p.ends_on) : "—"}</span>
                </Td>
                <Td>
                  <Badge tone={TONE[p.status as keyof typeof TONE] ?? "neutral"}>
                    {STATUS.get(p.status) ?? p.status}
                  </Badge>
                </Td>
                {canWrite ? (
                <Td align="right">
                  <RowMenu
                    table="projects"
                    id={p.id}
                    subject={p.name}
                    voidLabel="Void project"
                    fields={fields}
                    icon={<Briefcase className="size-4" />}
                    look="plain"
                    initial={{
                      code: p.code,
                      name: p.name,
                      supervisor: p.supervisor ?? "",
                      customer_id: p.customer_id ?? "",
                      location: p.location ?? "",
                      contract_value: p.contract_value ?? "",
                      billing_type: p.billing_type ?? "",
                      starts_on: p.starts_on ?? "",
                      ends_on: p.ends_on ?? "",
                      status: p.status,
                      description: p.description ?? "",
                    }}
                  />
                </Td>
                ) : null}
              </Tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
