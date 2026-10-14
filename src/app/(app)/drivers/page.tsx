import { Users, Wallet, AlertTriangle, Banknote } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Table, Th, Td, Tr, Badge, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { CreateButton, RowMenu, ActionFormButton } from "@/components/ui/crud";
import { driverFields, floatFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { today } from "@/lib/options";
import { money, money2, num, initials } from "@/lib/format";

export const dynamic = "force-dynamic";

const TONE: Record<string, "good" | "warn" | "neutral" | "crit"> = {
  active: "good", on_leave: "warn", abroad: "warn", suspended: "crit", exited: "neutral",
};

export default async function DriversPage() {
  const supabase = await createClient();
  const [{ data: drivers }, { data: expiries }, { data: trips }, { data: vehicles }, { data: recentTrips }] =
    await Promise.all([
      supabase.from("drivers").select("*").is("deleted_at", null).order("code"),
      supabase.from("document_expiries").select("driver_id, state").not("driver_id", "is", null),
      supabase.from("trips").select("driver_id").is("deleted_at", null),
      supabase.from("vehicles").select("id, code, plate").eq("kind", "truck").is("deleted_at", null).order("code"),
      supabase.from("trips").select("id, trip_no, origin, destination").is("deleted_at", null)
        .order("planned_for", { ascending: false }).limit(60),
    ]);

  const tripCount = new Map<string, number>();
  (trips ?? []).forEach((t) => {
    if (t.driver_id) tripCount.set(t.driver_id, (tripCount.get(t.driver_id) ?? 0) + 1);
  });
  const docIssues = new Map<string, number>();
  (expiries ?? []).forEach((d) => {
    if (d.driver_id && (d.state === "expiring" || d.state === "expired"))
      docIssues.set(d.driver_id, (docIssues.get(d.driver_id) ?? 0) + 1);
  });

  const rows = drivers ?? [];
  const floatOut = rows.reduce((a, d) => a + Number(d.float_balance ?? 0), 0);

  const vehicleOpts = toOptions(vehicles, (v) => `${v.code} · ${v.plate}`);
  const driverOpts = toOptions(rows, (d) => `${d.code} · ${d.full_name}`);
  const tripOpts = toOptions(recentTrips, (t) => `${t.trip_no} · ${t.origin} → ${t.destination}`);
  const fields = driverFields(vehicleOpts);
  const cashFields = floatFields(driverOpts, tripOpts);

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Operations"
        title="Drivers"
        subtitle="Pay structure, documents and the cash each driver is currently holding — the float that has to reconcile."
        action={
          <>
            <ActionFormButton table="driver_float" label="Cash movement" icon={<Banknote className="size-3.5" />}
              title="Record a cash movement"
              description="Advances raise what a driver is holding; returns and approved spending bring it back down."
              fields={cashFields} defaults={{ kind: "advance", occurred_on: today() }} size="md" />
            <CreateButton table="drivers" label="Add driver" fields={fields}
              description="The mobile number is how he receives his app invite and signs in."
              defaults={{ status: "active", language: "en", join_date: today() }} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="On strength" value={rows.filter((d) => d.status === "active").length} format="int" icon={<Users className="size-4" />} />
        <StatTile label="Cash float outstanding" value={floatOut} format="money" tone={floatOut > 0 ? "warn" : "neutral"} icon={<Wallet className="size-4" />} delay={0.05} />
        <StatTile label="Monthly base salaries" value={rows.reduce((a, d) => a + Number(d.base_salary ?? 0), 0)} format="money" delay={0.1} />
        <StatTile label="Documents needing attention" value={[...docIssues.values()].reduce((a, b) => a + b, 0)} format="int" tone="crit" icon={<AlertTriangle className="size-4" />} delay={0.15} />
      </div>

      <Reveal delay={0.2}>
        <Card className="mt-4 overflow-hidden">
          <Table>
            <thead>
              <tr>
                <Th>Driver</Th><Th>Nationality</Th><Th>Licence</Th><Th>Status</Th>
                <Th align="right">Trips</Th><Th align="right">Base salary</Th>
                <Th align="right">Per trip</Th><Th align="right">Cash held</Th><Th>Documents</Th>
                <Th align="right"></Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => {
                const issues = docIssues.get(d.id) ?? 0;
                return (
                  <Tr key={d.id}>
                    <Td>
                      <span className="flex items-center gap-2.5">
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-600 text-[0.7rem] font-semibold text-white">
                          {initials(d.full_name)}
                        </span>
                        <span>
                          <span className="block text-[0.86rem] font-medium">{d.full_name}</span>
                          <span className="block font-mono text-[0.72rem] text-[var(--text-faint)]">
                            {d.code} · {d.phone}
                          </span>
                        </span>
                      </span>
                    </Td>
                    <Td className="text-[0.84rem]">{d.nationality ?? "—"}</Td>
                    <Td className="text-[0.82rem]">
                      {d.licence_no}
                      <span className="block text-[0.72rem] text-[var(--text-faint)]">{d.licence_classes}</span>
                    </Td>
                    <Td><Badge tone={TONE[d.status] ?? "neutral"}>{d.status.replace("_", " ")}</Badge></Td>
                    <Td align="right">{num(tripCount.get(d.id) ?? 0)}</Td>
                    <Td align="right">{money(d.base_salary)}</Td>
                    <Td align="right">{money(d.per_trip_rate)}</Td>
                    <Td align="right" className={Number(d.float_balance) > 0 ? "font-medium text-warn-600 dark:text-warn-300" : ""}>
                      {money2(d.float_balance)}
                    </Td>
                    <Td>
                      {issues ? <Badge tone="crit">{issues} expiring</Badge> : <Badge tone="good">Clear</Badge>}
                    </Td>
                    <Td align="right">
                      <RowMenu
                        table="drivers"
                        id={d.id}
                        subject={d.full_name}
                        voidLabel="Mark as left"
                        fields={fields}
                        initial={{
                          code: d.code, full_name: d.full_name, phone: d.phone,
                          alt_phone: d.alt_phone ?? "", nationality: d.nationality ?? "",
                          date_of_birth: d.date_of_birth ?? "", language: d.language,
                          status: d.status, licence_no: d.licence_no ?? "",
                          licence_classes: d.licence_classes ?? "", join_date: d.join_date ?? "",
                          sponsor_entity: d.sponsor_entity ?? "",
                          default_vehicle_id: d.default_vehicle_id ?? "",
                          base_salary: d.base_salary, per_trip_rate: d.per_trip_rate,
                          per_km_rate: d.per_km_rate, overtime_rate: d.overtime_rate,
                          per_diem: d.per_diem, emergency_name: d.emergency_name ?? "",
                          emergency_phone: d.emergency_phone ?? "",
                        }}
                      />
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      </Reveal>
    </div>
  );
}
