import { Wrench, Warehouse, Columns3, HardHat, CalendarClock, AlertTriangle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { CreateButton, RowMenu } from "@/components/ui/crud";
import { FilterChips, SearchBox } from "@/components/ui/toolbar";
import { serviceCenterFields, serviceScheduleFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { SERVICE_SPECIALIZATIONS, RECURRENCE_UNITS } from "@/lib/options";
import { fullDate, isoDate, num } from "@/lib/format";
import { isMechanic } from "@/lib/roles";

export const dynamic = "force-dynamic";

const SPEC = new Map(SERVICE_SPECIALIZATIONS.map((o) => [o.value, o.label]));
const UNIT = new Map(RECURRENCE_UNITS.map((o) => [o.value, o.label.toLowerCase()]));

function addDays(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + n);
  return isoDate(date);
}

export default async function GaragePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const { view = "centers", q = "" } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  const mechanic = isMechanic(me?.role);
  const [{ data: centers }, { data: schedules }, { data: vehicles }] = await Promise.all([
    supabase.from("service_centers").select("*").is("deleted_at", null).order("name"),
    supabase.from("service_schedules").select("*, vehicles(code, plate, odometer)").is("deleted_at", null).order("label"),
    supabase.from("vehicles").select("id, code, plate").is("deleted_at", null).order("code"),
  ]);

  const today = isoDate();
  const weekEnd = addDays(today, 7);
  const needle = q.trim().toLowerCase();
  const scheduleView = view === "schedules";

  const centerRows = (centers ?? []).filter((c) => {
    if (!needle) return true;
    return [c.name, c.city, c.location, c.contact_name, c.phone].some((v) =>
      String(v ?? "").toLowerCase().includes(needle),
    );
  });
  const scheduleRows = (schedules ?? []).filter((s) => {
    if (!needle) return true;
    const vehicle = s.vehicles as { code: string; plate: string } | null;
    return [s.label, s.description, vehicle?.code, vehicle?.plate].some((v) =>
      String(v ?? "").toLowerCase().includes(needle),
    );
  });

  const activeCenters = (centers ?? []).filter((c) => c.is_active).length;
  const bays = (centers ?? []).reduce((a, c) => a + Number(c.bay_count ?? 0), 0);
  const specialists = (centers ?? []).filter((c) => c.specialization === "heavy_equipment").length;

  function timing(s: NonNullable<typeof schedules>[number]) {
    const vehicle = s.vehicles as { odometer: number | null } | null;
    const odo = Number(vehicle?.odometer ?? 0);
    const dueKm = s.next_due_km == null ? null : Number(s.next_due_km);
    const overdue = Boolean(
      s.is_active && ((s.next_due_on && s.next_due_on < today) || (dueKm != null && dueKm > 0 && odo >= dueKm)),
    );
    const dueWeek = Boolean(s.is_active && !overdue && s.next_due_on && s.next_due_on <= weekEnd);
    return { overdue, dueWeek };
  }
  const timed = (schedules ?? []).map((s) => ({ ...s, ...timing(s) }));
  const dueWeek = timed.filter((s) => s.dueWeek).length;
  const overdue = timed.filter((s) => s.overdue).length;

  const centerFields = serviceCenterFields();
  const scheduleFields = serviceScheduleFields(toOptions(vehicles, (v) => `${v.code} · ${v.plate}`));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Maintenance & garage"
        title="Garage management"
        subtitle="Service centers, maintenance scheduling & workshop operations"
        action={
          scheduleView ? (
            <CreateButton
              table="service_schedules"
              label="New schedule"
              fields={scheduleFields}
              defaults={{
                label: "Oil change",
                recurrence_type: "distance",
                recurrence_unit: "km",
                recurrence_value: 5000,
                last_done_km: 0,
                next_due_km: 0,
                remind_days: 7,
                remind_km: 500,
                is_active: true,
              }}
            />
          ) : mechanic ? null : (
            <CreateButton
              table="service_centers"
              label="New service center"
              fields={centerFields}
              defaults={{ specialization: "general", city: "Abu Dhabi", bay_count: 1, is_active: true }}
            />
          )
        }
      />

      <div className="mb-4">
        <FilterChips
          options={[
            { key: "centers", label: "Service centers" },
            { key: "schedules", label: "Maintenance schedule" },
          ]}
        />
      </div>

      {scheduleView ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatTile label="Total schedules" value={(schedules ?? []).length} format="int" icon={<CalendarClock className="size-4" />} />
          <StatTile label="Due this week" value={dueWeek} format="int" tone={dueWeek ? "warn" : "good"} icon={<AlertTriangle className="size-4" />} delay={0.05} />
          <StatTile label="Overdue" value={overdue} format="int" tone={overdue ? "crit" : "good"} icon={<AlertTriangle className="size-4" />} delay={0.1} />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Total centers" value={(centers ?? []).length} format="int" icon={<Wrench className="size-4" />} />
          <StatTile label="Active centers" value={activeCenters} format="int" tone="good" icon={<Warehouse className="size-4" />} delay={0.05} />
          <StatTile label="Total service bays" value={bays} format="int" icon={<Columns3 className="size-4" />} delay={0.1} />
          <StatTile label="Heavy equipment specialists" value={specialists} format="int" icon={<HardHat className="size-4" />} delay={0.15} />
        </div>
      )}

      <Reveal delay={0.2}>
        <Card className="mt-4 overflow-hidden">
          <CardHeader
            title={scheduleView ? "Schedules" : "Service centers"}
            action={
              <SearchBox
                placeholder={scheduleView ? "Vehicle or service…" : "Name, city, or contact…"}
              />
            }
          />
          {scheduleView ? (
            scheduleRows.length ? (
              <Table>
                <thead>
                  <tr>
                    <Th>Vehicle</Th><Th>Service</Th><Th>Recurrence</Th>
                    <Th align="right">Last service</Th><Th align="right">Next service</Th>
                    <Th>Status</Th><Th align="right"></Th>
                  </tr>
                </thead>
                <tbody>
                  {scheduleRows.map((s) => {
                    const vehicle = s.vehicles as { code: string; plate: string } | null;
                    const state = timing(s);
                    const unit = UNIT.get(s.recurrence_unit) ?? s.recurrence_unit;
                    return (
                      <Tr key={s.id}>
                        <Td>
                          <span className="block font-mono text-[0.8rem] font-medium">{vehicle?.code ?? "—"}</span>
                          <span className="block text-[0.75rem] text-[var(--text-faint)]">{vehicle?.plate}</span>
                        </Td>
                        <Td className="text-[0.85rem]">{s.label}</Td>
                        <Td className="text-[0.82rem] text-[var(--text-soft)]">
                          <span className="block">{s.recurrence_type === "time" ? "Time" : "Distance"}</span>
                          <span className="block text-[var(--text-faint)]">
                            {s.recurrence_value == null ? "—" : `${num(s.recurrence_value)} ${unit}`}
                          </span>
                        </Td>
                        <Td align="right" className="text-[0.82rem]">
                          <span className="block">{fullDate(s.last_done_on)}</span>
                          <span className="block text-[var(--text-faint)]">{s.last_done_km == null ? "" : `${num(s.last_done_km)} km`}</span>
                        </Td>
                        <Td align="right" className="text-[0.82rem]">
                          <span className="block">{fullDate(s.next_due_on)}</span>
                          <span className="block text-[var(--text-faint)]">{s.next_due_km == null ? "" : `${num(s.next_due_km)} km`}</span>
                        </Td>
                        <Td>
                          {!s.is_active ? (
                            <Badge tone="neutral">Inactive</Badge>
                          ) : state.overdue ? (
                            <Badge tone="crit">Overdue</Badge>
                          ) : state.dueWeek ? (
                            <Badge tone="warn">Due this week</Badge>
                          ) : (
                            <Badge tone="good">Active</Badge>
                          )}
                        </Td>
                        <Td align="right">
                          <RowMenu
                            table="service_schedules"
                            id={s.id}
                            subject={s.label}
                            voidLabel="Void schedule"
                            fields={scheduleFields}
                            initial={{
                              vehicle_id: s.vehicle_id,
                              label: s.label,
                              description: s.description ?? "",
                              recurrence_type: s.recurrence_type,
                              recurrence_unit: s.recurrence_unit,
                              recurrence_value: s.recurrence_value ?? "",
                              last_done_on: s.last_done_on ?? "",
                              last_done_km: s.last_done_km ?? "",
                              next_due_on: s.next_due_on ?? "",
                              next_due_km: s.next_due_km ?? "",
                              remind_days: s.remind_days ?? "",
                              remind_km: s.remind_km ?? "",
                              is_active: s.is_active,
                            }}
                          />
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
            ) : (
              <Empty
                icon={<CalendarClock className="size-6" />}
                title="No maintenance schedules found"
                hint={needle ? "Nothing matches that search." : "Add the first interval and it will show here."}
              />
            )
          ) : centerRows.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Name & city</Th><Th>Specialization</Th><Th>Contact</Th>
                  <Th align="right">Service bays</Th><Th>Status</Th>
                  {mechanic ? null : <Th align="right"></Th>}
                </tr>
              </thead>
              <tbody>
                {centerRows.map((c) => (
                  <Tr key={c.id}>
                    <Td>
                      <span className="block text-[0.85rem] font-medium">{c.name}</span>
                      <span className="block text-[0.75rem] text-[var(--text-faint)]">{c.city || c.location || "—"}</span>
                    </Td>
                    <Td className="text-[0.82rem]">{SPEC.get(c.specialization) ?? c.specialization}</Td>
                    <Td>
                      <span className="block text-[0.82rem]">{c.contact_name || "—"}</span>
                      <span className="block text-[0.75rem] text-[var(--text-faint)]">{c.phone}</span>
                    </Td>
                    <Td align="right">{num(c.bay_count)}</Td>
                    <Td>
                      {c.is_active ? <Badge tone="good" dot>Active</Badge> : <Badge tone="neutral">Inactive</Badge>}
                    </Td>
                    {mechanic ? null : (
                    <Td align="right">
                      <RowMenu
                        table="service_centers"
                        id={c.id}
                        subject={c.name}
                        voidLabel="Void service center"
                        fields={centerFields}
                        initial={{
                          name: c.name,
                          specialization: c.specialization,
                          location: c.location ?? "",
                          city: c.city ?? "",
                          address: c.address ?? "",
                          contact_name: c.contact_name ?? "",
                          phone: c.phone ?? "",
                          email: c.email ?? "",
                          bay_count: c.bay_count,
                          is_active: c.is_active,
                        }}
                      />
                    </Td>
                    )}
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <Empty
              icon={<Wrench className="size-6" />}
              title="No service centers found"
              hint={needle ? "Nothing matches that search." : "Add the workshops the fleet uses."}
            />
          )}
        </Card>
      </Reveal>
    </div>
  );
}
