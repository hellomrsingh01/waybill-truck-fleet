import { Wrench, CalendarClock, AlertTriangle, Timer } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { CreateButton, RowMenu } from "@/components/ui/crud";
import { maintenanceFields, without } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { today } from "@/lib/options";
import { money, num, fullDate } from "@/lib/format";
import { canWriteOps, isMechanic } from "@/lib/roles";

export const dynamic = "force-dynamic";

const TONE: Record<string, "good" | "brand" | "warn" | "neutral" | "crit"> = {
  planned: "neutral", in_progress: "warn", completed: "good", cancelled: "crit",
};

export default async function MaintenancePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  const mechanic = isMechanic(me?.role);
  const canWrite = canWriteOps(me?.role);
  const [{ data: jobs }, { data: schedules }, { data: vehicles }] = await Promise.all([
    supabase.from("maintenance").select("*, vehicles(code, plate)").is("deleted_at", null)
      .order("scheduled_for", { ascending: false }),
    supabase.from("service_schedules").select("*, vehicles(code, odometer)").is("deleted_at", null),
    supabase.from("vehicles").select("id, code, plate, odometer").is("deleted_at", null).order("code"),
  ]);

  const rows = jobs ?? [];
  const open = rows.filter((j) => j.status === "planned" || j.status === "in_progress");
  const spend = rows.reduce((a, j) => a + Number(j.parts_cost ?? 0) + Number(j.labour_cost ?? 0), 0);
  const downtime = rows.reduce((a, j) => a + Number(j.downtime_hours ?? 0), 0);

  const vmap = new Map((vehicles ?? []).map((v) => [v.id, v]));
  const fields = mechanic
    ? without(maintenanceFields(toOptions(vehicles, (v) => `${v.code} · ${v.plate}`)), ["parts_cost", "labour_cost"])
    : maintenanceFields(toOptions(vehicles, (v) => `${v.code} · ${v.plate}`));
  const due = (schedules ?? [])
    .map((s) => {
      const v = vmap.get(s.vehicle_id);
      const sinceKm = Number(v?.odometer ?? 0) - Number(s.last_done_km ?? 0);
      const remaining = s.every_km == null ? null : Number(s.every_km) - sinceKm;
      return { ...s, code: v?.code ?? "—", sinceKm, remaining };
    })
    .sort((a, b) => (a.remaining ?? Number.POSITIVE_INFINITY) - (b.remaining ?? Number.POSITIVE_INFINITY));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Workshop"
        title="Maintenance"
        subtitle="Service intervals read the odometer straight from trip logs, so the warning arrives before the interval passes rather than after."
        action={canWrite ? <CreateButton table="maintenance" label="New work order" fields={fields}
          defaults={{ kind: "service", status: "planned", scheduled_for: today(), in_house: false }} /> : undefined}
      />

      <div className={`grid grid-cols-2 gap-3 ${mechanic ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
        <StatTile label="Open jobs" value={open.length} format="int" tone={open.length ? "warn" : "good"} icon={<Wrench className="size-4" />} />
        {mechanic ? null : (
        <StatTile label="Maintenance spend" value={spend} format="money" delay={0.05} />
        )}
        <StatTile label="Downtime" value={downtime} format="int" hint="hours off the road" tone="crit" icon={<Timer className="size-4" />} delay={0.1} />
        <StatTile label="Services approaching" value={due.filter((d) => d.remaining != null && d.remaining < 3000).length} format="int" tone="warn" icon={<CalendarClock className="size-4" />} delay={0.15} />
      </div>

      <Reveal delay={0.2}>
        <Card className="mt-4 overflow-hidden">
          <CardHeader title="Service due" subtitle="Distance remaining before the next interval" />
          <Table>
            <thead>
              <tr><Th>Truck</Th><Th>Schedule</Th><Th align="right">Interval</Th><Th align="right">Since last</Th><Th align="right">Remaining</Th><Th>State</Th></tr>
            </thead>
            <tbody>
              {due.map((d) => (
                <Tr key={d.id}>
                  <Td className="font-mono text-[0.8rem] font-medium">{d.code}</Td>
                  <Td className="text-[0.85rem]">{d.label}</Td>
                  <Td align="right">{d.every_km == null ? "By date" : `${num(d.every_km)} km`}</Td>
                  <Td align="right">{d.every_km == null ? "—" : `${num(d.sinceKm)} km`}</Td>
                  <Td align="right" className="font-medium">{d.remaining == null ? "—" : `${num(d.remaining)} km`}</Td>
                  <Td>
                    {d.remaining == null ? (
                      <Badge tone="neutral">Scheduled</Badge>
                    ) : d.remaining <= 0 ? (
                      <Badge tone="crit"><AlertTriangle className="size-3" /> Overdue</Badge>
                    ) : d.remaining < 3000 ? (
                      <Badge tone="warn">Due soon</Badge>
                    ) : (
                      <Badge tone="good">In range</Badge>
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </Reveal>

      <Reveal delay={0.26}>
        <Card className="mt-4 overflow-hidden">
          <CardHeader title="Work orders" />
          {rows.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Truck</Th><Th>Job</Th><Th>Kind</Th><Th>Workshop</Th><Th align="right">Scheduled</Th>
                  {mechanic ? null : <Th align="right">Parts</Th>}
                  {mechanic ? null : <Th align="right">Labour</Th>}
                  <Th align="right">Downtime</Th><Th>Status</Th>
                  {canWrite ? <Th align="right"></Th> : null}
                </tr>
              </thead>
              <tbody>
                {rows.map((j) => (
                  <Tr key={j.id}>
                    <Td className="font-mono text-[0.8rem]">{(j.vehicles as { code: string } | null)?.code}</Td>
                    <Td className="text-[0.85rem]">{j.title}</Td>
                    <Td><Badge tone="neutral">{j.kind}</Badge></Td>
                    <Td className="text-[0.82rem] text-[var(--text-soft)]">
                      {j.in_house ? "In-house" : (j.workshop ?? "—")}
                    </Td>
                    <Td align="right" className="text-[0.82rem]">{fullDate(j.scheduled_for)}</Td>
                    {mechanic ? null : <Td align="right">{money(j.parts_cost)}</Td>}
                    {mechanic ? null : <Td align="right">{money(j.labour_cost)}</Td>}
                    <Td align="right">{Number(j.downtime_hours) ? `${num(j.downtime_hours)}h` : "—"}</Td>
                    <Td><Badge tone={TONE[j.status] ?? "neutral"} dot={j.status === "in_progress"}>
                      {j.status.replace("_", " ")}
                    </Badge></Td>
                    {canWrite ? (
                    <Td align="right">
                      <RowMenu table="maintenance" id={j.id} subject={j.title} fields={fields}
                        voidLabel="Void work order"
                        initial={{
                          vehicle_id: j.vehicle_id, kind: j.kind, status: j.status,
                          title: j.title, description: j.description ?? "",
                          workshop: j.workshop ?? "", in_house: j.in_house,
                          odometer: j.odometer ?? "", scheduled_for: j.scheduled_for ?? "",
                          started_at: j.started_at ? String(j.started_at).slice(0, 16) : "",
                          completed_at: j.completed_at ? String(j.completed_at).slice(0, 16) : "",
                          parts_cost: j.parts_cost, labour_cost: j.labour_cost,
                          downtime_hours: j.downtime_hours,
                        }} />
                    </Td>
                    ) : null}
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : <Empty title="No maintenance recorded" />}
        </Card>
      </Reveal>
    </div>
  );
}
