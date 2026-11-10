import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/primitives";
import { CreateButton } from "@/components/ui/crud";
import { Tabs, ExportButton } from "@/components/ui/toolbar";
import { vehicleFields, documentFields, without } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { canWriteOps, isMechanic } from "@/lib/roles";
import { VehiclesTab, type Vehicle } from "./vehicles-tab";
import { DocumentsTab, type Doc } from "./documents-tab";
import { ComplianceTab, type Compliance } from "./compliance-tab";

export const dynamic = "force-dynamic";

type Params = {
  tab?: string; view?: string; type?: string; lens?: string;
  q?: string; status?: string; fuel?: string; equipment?: string;
  expiry?: string; page?: string;
};

export default async function FleetPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const sp = await searchParams;
  const tab = sp.tab === "documents" || sp.tab === "compliance" ? sp.tab : "vehicles";
  const page = Math.max(1, Number(sp.page ?? 1) || 1);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  const mechanic = isMechanic(me?.role);
  const canWrite = canWriteOps(me?.role);
  const vFields = mechanic
    ? without(vehicleFields(), ["purchase_cost", "purchase_date", "monthly_depreciation", "monthly_insurance", "tag"])
    : vehicleFields();

  const [{ data: inventory }, { data: pnl }, { data: compliance }, { data: docs }, { data: drivers }, { data: fills }] =
    await Promise.all([
      supabase.from("vehicle_inventory").select("*").order("code"),
      supabase.from("vehicle_pnl").select("id, revenue, margin, total_km, trip_count, maintenance_cost, cost_per_km"),
      supabase.from("vehicle_compliance").select("*").order("plate"),
      supabase
        .from("vehicle_doc_current")
        .select("*, vehicles!inner(code, plate, company_vehicle_id)")
        .order("expires_on", { nullsFirst: false }),
      supabase.from("drivers").select("id, code, full_name").is("deleted_at", null).order("full_name"),
      supabase.from("fuel_logs").select("vehicle_id, filled_at, litres, amount, l_per_100km, full_tank").is("deleted_at", null),
    ]);

  const fuelMap = new Map<string, { avg: number | null; fullAt: string | null; fullLitres: number | null; fullAmount: number | null }>();
  const samples = new Map<string, number[]>();
  for (const fill of fills ?? []) {
    if (fill.l_per_100km != null) {
      const list = samples.get(fill.vehicle_id) ?? [];
      list.push(Number(fill.l_per_100km));
      samples.set(fill.vehicle_id, list);
    }
    if (!fill.full_tank) continue;
    const current = fuelMap.get(fill.vehicle_id);
    if (current?.fullAt && current.fullAt >= fill.filled_at) continue;
    fuelMap.set(fill.vehicle_id, {
      avg: null,
      fullAt: fill.filled_at,
      fullLitres: Number(fill.litres),
      fullAmount: Number(fill.amount),
    });
  }
  for (const [id, list] of samples) {
    const avg = list.reduce((sum, n) => sum + n, 0) / list.length;
    const current = fuelMap.get(id);
    fuelMap.set(id, {
      avg,
      fullAt: current?.fullAt ?? null,
      fullLitres: current?.fullLitres ?? null,
      fullAmount: current?.fullAmount ?? null,
    });
  }

  const vehicles = (inventory ?? []) as Vehicle[];
  const pnlMap = new Map(
    (pnl ?? []).map((p) => [String(p.id), p as Record<string, number | null>]),
  );

  // The document list is one row per vehicle-and-type — the governing paper,
  // not every superseded copy. A renewal replaces what it renews in this view.
  const documents: Doc[] = (docs ?? []).map((d) => {
    const v = d.vehicles as unknown as {
      code: string; plate: string; company_vehicle_id: string | null;
    } | null;
    const { vehicles: _drop, ...rest } = d as Record<string, unknown>;
    void _drop;
    return {
      ...(rest as Doc),
      id: String(d.document_id),
      vehicle_code: v?.code ?? null,
      plate: v?.plate ?? null,
      company_vehicle_id: v?.company_vehicle_id ?? null,
    };
  });

  const vehicleOptions = toOptions(vehicles, (v) => `${v.code} · ${v.plate}`);
  const driverOptions = toOptions(drivers, (d) => `${d.code} · ${d.full_name}`);
  const dFields = documentFields(driverOptions, vehicleOptions, mechanic ? "vehicle" : "all");

  const ACTION = {
    vehicles: (
      <>
        <ExportButton
          rows={vehicles.map((v) => ({
            plate: v.plate, company_vehicle_id: v.company_vehicle_id, fleet_no: v.code,
            asset_id: v.asset_id, make: v.make, model: v.model, year: v.year,
            chassis: v.vin, fuel: v.fuel, equipment: v.equipment_type,
            status: v.status, assigned_driver: v.assigned_driver, trip: v.assigned_trip,
            odometer: v.odometer, docs_held: v.held, docs_required: v.total,
            expired_docs: v.expired_docs, next_expiry: v.next_expiry,
          }))}
          filename="vehicles"
        />
        {canWrite ? (
        <CreateButton
          table="vehicles"
          label="Add vehicle"
          fields={vFields}
          description="Depreciation and insurance entered here are apportioned into every trip's margin."
          defaults={{ kind: "truck", status: "available", ownership: "owned", fuel: "diesel", odometer: 0 }}
        />
        ) : null}
      </>
    ),
    documents: (
      <>
        <ExportButton
          rows={documents.map((d) => ({
            plate: d.plate, company_vehicle_id: d.company_vehicle_id,
            doc_type: d.doc_type, number: d.number, issued_on: d.issued_on,
            expires_on: d.expires_on, days_left: d.days_left, state: d.state,
          }))}
          filename="vehicle-documents"
        />
        {canWrite ? (
        <CreateButton
          table="documents"
          label="Add document"
          fields={dFields}
          description="Expiry alerts fire at 60, 30, 15 and 7 days. A lapsed document shows red on the compliance matrix."
          defaults={{ owner_kind: "vehicle" }}
        />
        ) : null}
      </>
    ),
    compliance: (
      <ExportButton
        rows={(compliance ?? []).map((c) => ({
          plate: c.plate, company_vehicle_id: c.company_vehicle_id,
          equipment: c.equipment_type, score: `${c.held}/${c.total}`,
          missing_required: c.missing_required, expired: c.expired,
          expiring: c.expiring,
          ...Object.fromEntries(
            Object.entries((c.states ?? {}) as Record<string, string>),
          ),
        }))}
        filename="fleet-compliance"
      />
    ),
  }[tab];

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Operations"
        title="Vehicle inventory"
        subtitle={mechanic
          ? "Every asset in the fleet and the papers that keep it legal. A truck that cannot pass a gate cannot leave the yard."
          : "Every asset in the fleet, the papers that keep it legal, and what it earns. A truck that cannot pass a gate is worth no more than one that cannot start."}
        action={ACTION}
      />

      <Tabs
        options={[
          { key: "vehicles", label: "Vehicles", count: vehicles.length },
          { key: "documents", label: "Documents", count: documents.length },
          { key: "compliance", label: "Compliance", count: (compliance ?? []).length },
        ]}
      />

      {tab === "vehicles" ? (
        <VehiclesTab
          vehicles={vehicles}
          pnl={pnlMap}
          view={sp.view ?? "all"}
          q={sp.q}
          status={sp.status}
          fuel={sp.fuel}
          equipment={sp.equipment}
          page={page}
          fuelSummary={fuelMap}
          showMoney={!mechanic}
          canWrite={canWrite}
          fields={vFields}
        />
      ) : null}

      {tab === "documents" ? (
        <DocumentsTab
          docs={documents}
          drivers={driverOptions}
          vehicles={vehicleOptions}
          type={sp.type ?? "all"}
          q={sp.q}
          expiry={sp.expiry}
          page={page}
          canWrite={canWrite}
        />
      ) : null}

      {tab === "compliance" ? (
        <ComplianceTab
          rows={(compliance ?? []) as unknown as Compliance[]}
          q={sp.q}
          lens={sp.lens}
        />
      ) : null}
    </div>
  );
}
