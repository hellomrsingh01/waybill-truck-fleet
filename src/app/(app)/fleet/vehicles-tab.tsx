import { Truck, Route, Wrench, UserCheck, CalendarClock, ShieldAlert } from "lucide-react";
import { Card, Table, Th, Td, Tr, Badge, Empty } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { RowMenu } from "@/components/ui/crud";
import { FilterChips, SearchBox, SelectFilter, Pagination } from "@/components/ui/toolbar";
import { vehicleFields } from "@/lib/forms";
import type { Field } from "@/components/ui/entity-form";
import { FUEL_TYPES, EQUIPMENT_TYPES, VEHICLE_STATUS } from "@/lib/options";
import { num, money, money2, shortDate } from "@/lib/format";
import { StatusPill, DOC_SHORT } from "./shared";

const PAGE_SIZE = 25;

export type Vehicle = Record<string, string | number | null> & { id: string };

export type FuelSummary = {
  avg: number | null;
  fullAt: string | null;
  fullLitres: number | null;
  fullAmount: number | null;
};

/** The chip row. `On trip` replaces FleetFlow's `On Rent`: we are a haulage
 *  fleet, so a truck that is out is carrying somebody's cargo, not on hire. */
const VIEWS = [
  { key: "all", label: "All", test: () => true },
  { key: "on_trip", label: "On trip", test: (v: Vehicle) => v.status === "on_trip" },
  { key: "available", label: "Available", test: (v: Vehicle) => v.status === "available" },
  { key: "idle", label: "Idle", test: (v: Vehicle) => v.status === "idle" },
  { key: "workshop", label: "Maintenance", test: (v: Vehicle) => v.status === "workshop" || v.status === "breakdown" },
  { key: "out", label: "Out of service", test: (v: Vehicle) => v.status === "out_of_service" },
  { key: "inactive", label: "Inactive", test: (v: Vehicle) => v.status === "inactive" || v.status === "returned" || v.status === "sold" },
  {
    key: "docs", label: "Docs expiring",
    test: (v: Vehicle) => Number(v.expired_docs ?? 0) > 0 || Number(v.expiring_docs ?? 0) > 0,
  },
] as const;

export function VehiclesTab({
  vehicles,
  pnl,
  view,
  q,
  status,
  fuel,
  equipment,
  page,
  fuelSummary,
  showMoney = true,
  canWrite = true,
  fields,
}: {
  vehicles: Vehicle[];
  pnl: Map<string, Record<string, number | null>>;
  view: string;
  q?: string;
  status?: string;
  fuel?: string;
  equipment?: string;
  page: number;
  fuelSummary: Map<string, FuelSummary>;
  showMoney?: boolean;
  canWrite?: boolean;
  fields?: Field[];
}) {
  const counts = Object.fromEntries(
    VIEWS.map((v) => [v.key, vehicles.filter(v.test).length]),
  ) as Record<string, number>;

  let rows = vehicles.filter((VIEWS.find((v) => v.key === view) ?? VIEWS[0]).test);
  if (status) rows = rows.filter((v) => v.status === status);
  if (fuel) rows = rows.filter((v) => v.fuel === fuel);
  if (equipment) rows = rows.filter((v) => v.equipment_type === equipment);
  if (q) {
    const needle = q.toLowerCase();
    rows = rows.filter((v) =>
      [v.plate, v.make, v.model, v.company_vehicle_id, v.code, v.asset_id, v.vin]
        .some((x) => String(x ?? "").toLowerCase().includes(needle)));
  }

  const total = rows.length;
  const start = (page - 1) * PAGE_SIZE;
  const shown = rows.slice(start, start + PAGE_SIZE);

  const formFields = fields ?? vehicleFields();
  const onTrip = vehicles.filter((v) => v.status === "on_trip").length;
  const maintenance = vehicles.filter((v) => v.status === "workshop" || v.status === "breakdown").length;
  const assigned = vehicles.filter((v) => v.assigned_driver).length;
  const expiring = vehicles.filter((v) => Number(v.expiring_docs ?? 0) > 0).length;
  const expired = vehicles.filter((v) => Number(v.expired_docs ?? 0) > 0).length;
  const averages = vehicles.flatMap((v) => {
    const avg = fuelSummary.get(v.id)?.avg;
    return avg == null ? [] : [avg];
  });
  const fleetAvg = averages.length ? averages.reduce((sum, n) => sum + n, 0) / averages.length : null;

  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-6">
        <StatTile label="Total fleet" value={vehicles.length} format="int" icon={<Truck className="size-4" />} />
        <StatTile label="On trip" value={onTrip} format="int" tone="brand" icon={<Route className="size-4" />} delay={0.04} />
        <StatTile label="In maintenance" value={maintenance} format="int" tone={maintenance ? "warn" : "neutral"} icon={<Wrench className="size-4" />} delay={0.08} />
        <StatTile label="Assigned" value={assigned} format="int" icon={<UserCheck className="size-4" />} delay={0.12} />
        <StatTile label="Expiring 60d" value={expiring} format="int" tone={expiring ? "warn" : "neutral"} icon={<CalendarClock className="size-4" />} delay={0.16} />
        <StatTile label="Expired docs" value={expired} format="int" tone={expired ? "crit" : "good"} icon={<ShieldAlert className="size-4" />} delay={0.2} />
      </div>
      <p className="mt-3 text-[0.82rem] text-[var(--text-soft)]">
        {fleetAvg == null
          ? "No truck has a scored fill yet, so there is no consumption average."
          : `Fleet average ${num(fleetAvg, 1)} L/100 km — the mean of each truck's own fills, across ${averages.length} ${averages.length === 1 ? "truck" : "trucks"}.`}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <FilterChips options={VIEWS.map((v) => ({ key: v.key, label: v.label, count: counts[v.key] }))} />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <SearchBox placeholder="Plate, make, model, CV ID…" />
        <SelectFilter param="status" allLabel="All status" options={VEHICLE_STATUS} />
        <SelectFilter param="fuel" allLabel="All fuel" options={FUEL_TYPES} />
        <SelectFilter param="equipment" allLabel="All equipment" options={EQUIPMENT_TYPES} />
      </div>

      <Reveal delay={0.24}>
        <Card className="mt-3 overflow-hidden">
          {shown.length ? (
            <>
              <Table>
                <thead>
                  <tr>
                    <Th>Vehicle</Th>
                    <Th>Status</Th>
                    <Th>Assignment</Th>
                    <Th>Documents</Th>
                    <Th align="right">Odometer</Th>
                    <Th align="right">Avg L/100 km</Th>
                    <Th>Last full tank</Th>
                    {showMoney ? <Th align="right">Revenue</Th> : null}
                    {showMoney ? <Th align="right">Margin</Th> : null}
                    {canWrite ? <Th align="right"></Th> : null}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((v) => {
                    const p = pnl.get(v.id);
                    const margin = Number(p?.margin ?? 0);
                    const fuel = fuelSummary.get(v.id);
                    return (
                      <Tr key={v.id}>
                        <Td>
                          <span className="block font-medium">{v.plate}</span>
                          <span className="block text-[0.78rem] text-[var(--text-soft)]">
                            {[v.make, v.model].filter(Boolean).join(" ")}
                            {v.year ? ` (${v.year})` : ""}
                          </span>
                          <span className="block font-mono text-[0.7rem] text-[var(--text-faint)]">
                            {v.company_vehicle_id ?? v.code}
                            {v.equipment_type ? ` · ${v.equipment_type}` : ""}
                          </span>
                        </Td>
                        <Td><StatusPill status={v.status as string | null} /></Td>
                        <Td>
                          {v.assigned_driver ? (
                            <>
                              <span className="block text-[0.84rem]">{v.assigned_driver}</span>
                              <span className="block font-mono text-[0.7rem] text-[var(--text-faint)]">
                                {v.assigned_trip}
                              </span>
                            </>
                          ) : (
                            <span className="text-[0.82rem] italic text-[var(--text-faint)]">Unassigned</span>
                          )}
                        </Td>
                        <Td><DocumentCell v={v} /></Td>
                        <Td align="right" className="tnum text-[0.84rem]">{num(Number(v.odometer ?? 0))} km</Td>
                        <Td align="right" className="tnum text-[0.84rem]">{fuel?.avg == null ? "—" : num(fuel.avg, 1)}</Td>
                        <Td>
                          {fuel?.fullAt ? (
                            <>
                              <span className="block text-[0.84rem]">{shortDate(fuel.fullAt)}</span>
                              <span className="block text-[0.72rem] text-[var(--text-soft)]">
                                {num(fuel.fullLitres, 1)} L{showMoney ? ` · ${money2(fuel.fullAmount)}` : ""}
                              </span>
                            </>
                          ) : (
                            <span className="text-[0.82rem] text-[var(--text-faint)]">Not recorded</span>
                          )}
                        </Td>
                        {showMoney ? <Td align="right" className="text-[0.84rem]">{money(p?.revenue)}</Td> : null}
                        {showMoney ? (
                        <Td align="right" className={margin >= 0
                          ? "font-medium text-good-500 dark:text-good-300"
                          : "font-medium text-crit-500 dark:text-crit-300"}>
                          {money(margin)}
                        </Td>
                        ) : null}
                        {canWrite ? (
                        <Td align="right">
                          <RowMenu
                            table="vehicles"
                            id={v.id}
                            subject={`${v.plate} (${v.code})`}
                            voidLabel="Retire vehicle"
                            fields={formFields}
                            initial={{
                              plate: v.plate, code: v.code, kind: v.kind, status: v.status,
                              company_vehicle_id: v.company_vehicle_id ?? "", asset_id: v.asset_id ?? "",
                              make: v.make ?? "", model: v.model ?? "", year: v.year ?? "",
                              vin: v.vin ?? "", engine_no: v.engine_no ?? "",
                              fuel: v.fuel ?? "diesel", equipment_type: v.equipment_type ?? "",
                              axle_config: v.axle_config ?? "", capacity_tons: v.capacity_tons ?? "",
                              gvw_kg: v.gvw_kg ?? "", seats: v.seats ?? "",
                              tank_litres: v.tank_litres ?? "",
                              baseline_l_per_100km: v.baseline_l_per_100km ?? "",
                              ownership: v.ownership, purchase_cost: v.purchase_cost ?? "",
                              purchase_date: v.purchase_date ?? "", odometer: v.odometer,
                              monthly_depreciation: v.monthly_depreciation,
                              monthly_insurance: v.monthly_insurance,
                              tag: v.tag ?? "", notes: v.notes ?? "",
                            }}
                          />
                        </Td>
                        ) : null}
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
              <Pagination page={page} pageSize={PAGE_SIZE} total={total} noun="vehicles" />
            </>
          ) : (
            <Empty
              title="No vehicles match"
              hint="Clear a filter, or add the unit if it is new to the fleet."
            />
          )}
        </Card>
      </Reveal>
    </>
  );
}

/** The soonest-lapsing paper, plus a count of anything already lapsed. What a
 *  yard manager needs at a glance is not how many documents exist but whether
 *  this truck can leave today. */
function DocumentCell({ v }: { v: Vehicle }) {
  const expired = Number(v.expired_docs ?? 0);
  const days = v.next_expiry_days === null ? null : Number(v.next_expiry_days);
  const short = DOC_SHORT[String(v.next_expiry_code ?? "")] ?? "Doc";

  if (expired > 0) {
    return (
      <div className="flex flex-wrap items-center gap-1">
        <Badge tone="crit">{expired} expired</Badge>
        {Number(v.missing_required ?? 0) > 0 ? (
          <Badge tone="warn">{v.missing_required} missing</Badge>
        ) : null}
      </div>
    );
  }
  if (Number(v.missing_required ?? 0) > 0) {
    return <Badge tone="warn">{v.missing_required} missing</Badge>;
  }
  if (days !== null && days <= 60) {
    return <Badge tone={days <= 30 ? "crit" : "warn"}>{short}: {days}d</Badge>;
  }
  return <Badge tone="good">{v.held ?? 0}/{v.total ?? 11} held</Badge>;
}
