"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { ok, fail, type ActionResult } from "@/lib/action-result";
import { canWriteBooks, isAccountant, isOffice } from "@/lib/roles";
import { notifyAssignedDriver } from "@/lib/notify-driver";

/* --------------------------------------------------------------------------
   One generic writer rather than fifteen near-identical ones.

   Security: the table and every column are allowlisted here, on the server.
   The client sends a table key and a bag of values; anything not named below
   is dropped before the query is built, so a crafted request cannot reach a
   column — or a table — that this module does not intend to expose. Row level
   security is still the backstop underneath.
   -------------------------------------------------------------------------- */

type Col = "text" | "num" | "int" | "bool" | "date" | "ts" | "uuid";

type TableSpec = { cols: Record<string, Col>; paths: string[]; label: string };

const TABLES = {
  vehicles: {
    label: "Vehicle",
    paths: ["/fleet", "/"],
    cols: {
      code: "text", plate: "text", kind: "text", make: "text", model: "text",
      year: "int", vin: "text", engine_no: "text", axle_config: "text",
      capacity_tons: "num", gvw_kg: "num", seats: "int",
      company_vehicle_id: "text", asset_id: "text", fuel: "text",
      equipment_type: "text", tag: "text",
      ownership: "text", purchase_cost: "num", purchase_date: "date",
      monthly_depreciation: "num", monthly_insurance: "num", odometer: "num",
      tank_litres: "num", baseline_l_per_100km: "num", status: "text", notes: "text",
    },
  },
  drivers: {
    label: "Employee",
    paths: ["/drivers", "/"],
    cols: {
      code: "text", full_name: "text", full_name_ar: "text", phone: "text", alt_phone: "text",
      nationality: "text", date_of_birth: "date", position: "text",
      licence_no: "text", licence_classes: "text", join_date: "date",
      employee_type: "text", classification: "text", visa_designation: "text",
      sponsor_entity: "text", status: "text", language: "text",
      emirates_id: "text", emirates_id_expires: "date", visa_number: "text",
      visa_status: "text", visa_expires: "date", passport_number: "text",
      passport_expires: "date", insurance_type: "text", insurance_expires: "date",
      work_permit_status: "text", accommodation_provided: "bool",
      base_salary: "num", per_trip_rate: "num", per_km_rate: "num",
      overtime_rate: "num", per_diem: "num",
      default_vehicle_id: "uuid", emergency_name: "text", emergency_phone: "text",
    },
  },
  customers: {
    label: "Customer",
    paths: ["/customers", "/"],
    cols: {
      code: "text", name: "text", legal_name: "text", tax_number: "text",
      email: "text", phone: "text", address: "text", payment_terms_days: "int",
      credit_limit: "num", free_hours: "num", detention_rate: "num",
      is_active: "bool", notes: "text",
    },
  },
  rate_cards: {
    label: "Rate card",
    paths: ["/customers"],
    cols: {
      customer_id: "uuid", origin: "text", destination: "text", basis: "text",
      rate: "num", min_charge: "num", effective_from: "date", effective_to: "date",
      is_active: "bool",
    },
  },
  trips: {
    label: "Trip",
    paths: ["/trips", "/"],
    cols: {
      trip_no: "text", customer_id: "uuid", vehicle_id: "uuid", trailer_id: "uuid",
      driver_id: "uuid", origin: "text", destination: "text", distance_km: "num",
      cargo_type: "text", weight_tons: "num", packages: "int", seal_no: "text",
      planned_for: "date",
      odo_start: "num", odo_end: "num", empty_km: "num",
      pod_path: "text", waybill_path: "text", notes: "text",
    },
  },
  expenses: {
    label: "Expense",
    paths: ["/expenses", "/trips", "/"],
    cols: {
      category_id: "uuid", trip_id: "uuid", vehicle_id: "uuid", driver_id: "uuid",
      vendor_id: "uuid", spent_on: "date", description: "text", amount: "num",
      currency: "text", fx_rate: "num", method: "text", receipt_path: "text",
    },
  },
  fuel_logs: {
    label: "Fuel entry",
    paths: ["/fuel", "/fleet", "/"],
    cols: {
      vehicle_id: "uuid", driver_id: "uuid", trip_id: "uuid", filled_at: "ts",
      litres: "num", unit_price: "num", amount: "num", odometer: "num",
      station: "text", receipt_path: "text", full_tank: "bool",
    },
  },
  parts: {
    label: "Part",
    paths: ["/inventory"],
    cols: {
      sku: "text", name: "text", category: "text", unit: "text", description: "text",
      compatible_makes: "text", compatible_models: "text",
      quantity: "num", reorder_level: "num", reorder_qty: "num",
      unit_cost: "num", selling_price: "num",
      vendor_id: "uuid", supplier_sku: "text", supplier_contact: "text",
      location: "text", shelf: "text", is_active: "bool", notes: "text",
    },
  },
  payroll_bonuses: {
    label: "Bonus",
    paths: ["/payroll"],
    cols: {
      driver_id: "uuid", bonus_type: "text", amount: "num",
      bonus_on: "date", description: "text",
    },
  },
  payroll_advances: {
    label: "Advance",
    paths: ["/payroll"],
    cols: {
      driver_id: "uuid", requested_on: "date", amount: "num",
      reason: "text", repayment_method: "text", notes: "text",
    },
  },
  payroll_deductions: {
    label: "Deduction",
    paths: ["/payroll"],
    cols: {
      driver_id: "uuid", deduction_type: "text", description: "text",
      amount: "num", is_percentage: "bool", frequency: "text",
      effective_from: "date", effective_to: "date", is_active: "bool",
    },
  },
  payroll_runs: {
    label: "Payroll run",
    paths: ["/payroll"],
    cols: {
      month: "int", year: "int", branch: "text", notes: "text",
    },
  },
  salary_configs: {
    label: "Salary configuration",
    paths: ["/payroll"],
    cols: {
      driver_id: "uuid", base_salary: "num", monthly_hours: "num", hourly_rate: "num",
      overtime_multiplier: "num", standby_multiplier: "num", holiday_multiplier: "num",
      payment_mode: "text", effective_from: "date", notes: "text",
    },
  },
  service_centers: {
    label: "Service center",
    paths: ["/garage"],
    cols: {
      name: "text", specialization: "text", location: "text", city: "text",
      address: "text", contact_name: "text", phone: "text", email: "text",
      bay_count: "int", is_active: "bool",
    },
  },
  service_schedules: {
    label: "Service schedule",
    paths: ["/garage", "/maintenance"],
    cols: {
      vehicle_id: "uuid", label: "text", description: "text",
      recurrence_type: "text", recurrence_unit: "text", recurrence_value: "num",
      last_done_on: "date", last_done_km: "num",
      next_due_on: "date", next_due_km: "num",
      remind_days: "int", remind_km: "num", is_active: "bool",
    },
  },
  maintenance: {
    label: "Work order",
    paths: ["/maintenance", "/fleet"],
    cols: {
      vehicle_id: "uuid", kind: "text", status: "text", title: "text",
      description: "text", workshop: "text", in_house: "bool", odometer: "num",
      scheduled_for: "date", started_at: "ts", completed_at: "ts",
      parts_cost: "num", labour_cost: "num", downtime_hours: "num",
    },
  },
  documents: {
    label: "Document",
    paths: ["/compliance", "/drivers", "/fleet", "/"],
    cols: {
      owner_kind: "text", driver_id: "uuid", vehicle_id: "uuid", doc_type: "text",
      title: "text", category: "text", training_category: "text",
      number: "text", issued_on: "date", expires_on: "date",
      issuing_authority: "text", file_path: "text", renewal_cost: "num", notes: "text",
    },
  },
  traffic_fines: {
    label: "Fine",
    paths: ["/fines", "/compliance", "/"],
    cols: {
      reference: "text", plate: "text", occurred_at: "ts", location: "text",
      offence: "text", amount: "num", black_points: "int", vehicle_id: "uuid",
      driver_id: "uuid", trip_id: "uuid", status: "text", deduct_from_driver: "bool",
    },
  },
  workforce_lists: {
    label: "List item",
    paths: ["/drivers"],
    cols: {
      kind: "text", name: "text", column_label: "text",
      in_compliance: "bool", is_active: "bool", sort_order: "int",
    },
  },
  vendors: {
    label: "Supplier",
    paths: ["/vendors"],
    cols: {
      code: "text", name: "text", category: "text", contact_name: "text",
      phone: "text", email: "text", tax_number: "text",
      payment_terms_days: "int", is_carrier: "bool", notes: "text",
    },
  },
  partners: {
    label: "Partner",
    paths: ["/partners"],
    cols: {
      name: "text", email: "text", phone: "text", ownership_pct: "num",
      monthly_salary: "num", joined_on: "date", is_active: "bool",
    },
  },
  partner_transactions: {
    label: "Ledger entry",
    paths: ["/partners"],
    cols: {
      partner_id: "uuid", kind: "text", amount: "num", occurred_on: "date", note: "text",
    },
  },
  driver_float: {
    label: "Cash movement",
    paths: ["/drivers"],
    cols: {
      driver_id: "uuid", kind: "text", amount: "num", occurred_on: "date",
      trip_id: "uuid", note: "text",
    },
  },
  payments: {
    label: "Payment",
    paths: ["/invoices", "/"],
    cols: {
      invoice_id: "uuid", received_on: "date", amount: "num", method: "text",
      reference: "text", note: "text",
    },
  },
  accounts: {
    label: "Account",
    paths: ["/accounting", "/financial-reports"],
    cols: {
      code: "text", name: "text", type: "text", side: "text", parent_code: "text",
      is_header: "bool", vat_rate: "num", description: "text", is_active: "bool",
    },
  },
  supplier_bills: {
    label: "Bill",
    paths: ["/bills", "/financial-reports", "/"],
    cols: {
      bill_no: "text", vendor_id: "uuid", vendor_ref: "text", bill_date: "date",
      due_date: "date", vehicle_id: "uuid", trip_id: "uuid", description: "text",
      subtotal: "num", tax_rate: "num", tax_amount: "num", total: "num",
      status: "text", file_path: "text",
    },
  },
  bill_payments: {
    label: "Bill payment",
    paths: ["/bills", "/financial-reports"],
    cols: {
      bill_id: "uuid", paid_on: "date", amount: "num", method: "text",
      reference: "text", note: "text",
    },
  },
  projects: {
    label: "Project",
    paths: ["/projects"],
    cols: {
      code: "text", name: "text", supervisor: "text", customer_id: "uuid",
      location: "text", contract_value: "num", billing_type: "text",
      starts_on: "date", ends_on: "date", status: "text", description: "text",
    },
  },
  purchase_orders: {
    label: "Purchase order",
    paths: ["/purchase-orders"],
    cols: {
      po_no: "text", vendor_id: "uuid", ordered_on: "date", expected_on: "date",
      received_on: "date", vehicle_id: "uuid", status: "text",
      subtotal: "num", tax_amount: "num", total: "num", notes: "text",
    },
  },
  quotations: {
    label: "Quotation",
    paths: ["/quotations"],
    cols: {
      quote_no: "text", customer_id: "uuid", issued_on: "date", valid_until: "date",
      origin: "text", destination: "text", cargo_type: "text", status: "text",
      subtotal: "num", tax_amount: "num", total: "num", decided_on: "date",
      lost_reason: "text", notes: "text",
    },
  },
  customer_sites: {
    label: "Site",
    paths: ["/customers"],
    cols: {
      customer_id: "uuid", name: "text", address: "text", city: "text",
      country: "text", geofence_m: "int", contact_name: "text", contact_phone: "text",
    },
  },
} satisfies Record<string, TableSpec>;

/** The only tables this module will ever write to. */
export type CrudTable = keyof typeof TABLES;

/** Yard and sales tables the accountant may read but not write. */
const ACCOUNTANT_LOCKED: ReadonlySet<CrudTable> = new Set([
  "vehicles", "drivers", "customers", "rate_cards", "trips", "fuel_logs",
  "parts", "service_centers", "service_schedules", "maintenance", "documents",
  "traffic_fines", "workforce_lists", "vendors", "partners", "partner_transactions",
  "driver_float", "projects", "quotations", "customer_sites",
]);

/** Receipts, payroll and the chart of accounts — not dispatch. */
const BOOKS_LOCKED: ReadonlySet<CrudTable> = new Set([
  "payments", "bill_payments", "accounts",
  "payroll_bonuses", "payroll_advances", "payroll_deductions", "payroll_runs",
  "salary_configs", "partners", "partner_transactions",
]);

function coerce(raw: unknown, type: Col) {
  if (raw === "" || raw === undefined || raw === null) return null;
  switch (type) {
    case "num": {
      const n = Number(raw);
      return Number.isFinite(n) ? n : null;
    }
    case "int": {
      const n = parseInt(String(raw), 10);
      return Number.isFinite(n) ? n : null;
    }
    case "bool":
      return raw === true || raw === "true" || raw === "on";
    case "ts":
      return new Date(String(raw)).toISOString();
    default:
      return String(raw);
  }
}

function clean(table: CrudTable, values: Record<string, unknown>) {
  const spec: TableSpec = TABLES[table];
  const out: Record<string, unknown> = {};
  for (const [key, type] of Object.entries(spec.cols)) {
    if (key in values) out[key] = coerce(values[key], type);
  }
  return out;
}

/**
 * The generated Supabase types describe each table's row shape precisely,
 * which is exactly what a generic writer cannot satisfy: the payload is only
 * known at runtime. The allowlist above is the actual guard — a column not
 * named there never reaches the query — so this one boundary drops the
 * generic and works against the untyped client.
 */
async function loose() {
  return (await createClient()) as unknown as SupabaseClient;
}

const COMMERCIAL = ["agreed_rate", "card_rate", "other_charges", "carrier_cost", "subcontracted"] as const;

/** A field the form sent but left empty is written as cleared (null), not skipped —
 *  otherwise blanking the rate-card price would silently keep the old one.
 *  `save_trip_commercials` turns a cleared not-null amount into 0. */
function commercialPayload(values: Record<string, unknown>): Record<string, number | boolean | null> | string {
  const out: Record<string, number | boolean | null> = {};
  for (const key of COMMERCIAL) {
    if (!(key in values)) continue;
    const raw = values[key];
    if (key === "subcontracted") {
      out[key] = raw === true || raw === "true" || raw === "on";
      continue;
    }
    if (raw === "" || raw == null) {
      out[key] = null;
      continue;
    }
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || n >= 1e12) return "Enter amounts as positive numbers";
    out[key] = n;
  }
  return out;
}

export async function saveRecord(
  table: CrudTable,
  values: Record<string, unknown>,
  id?: string,
): Promise<ActionResult<{ id: string }>> {
  const spec: TableSpec | undefined = TABLES[table];
  if (!spec) return fail(`Unknown record type "${table}"`);

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return fail("Not signed in");
    const { data: me } = await supabase
      .from("profiles")
      .select("role, tenant_id")
      .eq("id", user.id)
      .maybeSingle();
    if (!me) return fail("Not signed in");

    if (isAccountant(me.role) && ACCOUNTANT_LOCKED.has(table)) {
      return fail("You can view this, but you cannot change it");
    }
    if (!canWriteBooks(me.role) && BOOKS_LOCKED.has(table)) {
      return fail("You can view this, but you cannot change it");
    }

    if (table === "vehicles" && !id) {
      const [{ count }, { data: tenant }] = await Promise.all([
        supabase
          .from("vehicles")
          .select("id", { count: "exact", head: true })
          .is("deleted_at", null),
        supabase.from("tenants").select("vehicle_limit").eq("id", me.tenant_id).maybeSingle(),
      ]);
      const limit = Number(tenant?.vehicle_limit ?? 0);
      if (limit > 0 && (count ?? 0) >= limit) {
        return fail(`Vehicle limit reached (${limit}). Ask the platform operator to raise the plan.`);
      }
    }

    if (table === "trips") {
      if (me.role === "accountant" || me.role === "mechanic") {
        return fail("You cannot change a trip");
      }
      if (me.role === "driver" && id) {
        const { data: existing } = await supabase
          .from("trips")
          .select("awaiting_approval")
          .eq("id", id)
          .maybeSingle();
        if (!existing?.awaiting_approval) return fail("Submit this change for approval");
      }
    }

    const writer = await loose();
    const payload = clean(table, values);
    if (table === "trips" && me.role === "driver") delete payload.driver_id;
    const money = table === "trips" && isOffice(me.role) ? commercialPayload(values) : null;
    if (typeof money === "string") return fail(money);

    if (id) {
      const { data, error } = await writer
        .from(table)
        .update(payload)
        .eq("id", id)
        .select("id")
        .single();
      if (error) throw error;
      if (money && Object.keys(money).length) {
        const { error: moneyErr } = await supabase.rpc("save_trip_commercials", {
          p_trip: id,
          p_money: money,
          p_release: false,
        });
        if (moneyErr) throw moneyErr;
      }
      if (table === "trips" && isOffice(me.role)) {
        const { data: trip } = await supabase
          .from("trips")
          .select("id, tenant_id, trip_no, planned_for, origin, destination, driver_id")
          .eq("id", id)
          .maybeSingle();
        if (trip?.driver_id) await notifyAssignedDriver(supabase, { ...trip, driver_id: trip.driver_id });
      }
      spec.paths.forEach((p) => revalidatePath(p));
      return ok({ id: data.id }, `${spec.label} updated`);
    }

    // An office trip is inserted held, and the rate write releases it in the
    // same transaction. If that write fails the trip waits in the approval
    // queue instead of going live at a zero rate.
    const { data, error } = await writer
      .from(table)
      .insert({ ...payload, tenant_id: me.tenant_id, ...(money ? { awaiting_approval: true } : {}) })
      .select("id")
      .single();
    if (error) throw error;
    if (money) {
      const { error: moneyErr } = await supabase.rpc("save_trip_commercials", {
        p_trip: data.id,
        p_money: money,
        p_release: true,
      });
      if (moneyErr) {
        spec.paths.forEach((p) => revalidatePath(p));
        return fail(`The trip was saved but its rate was not (${moneyErr.message}). It is waiting for approval — set the rate there.`);
      }
    }
    if (table === "trips" && isOffice(me.role)) {
      const { data: trip } = await supabase
        .from("trips")
        .select("id, tenant_id, trip_no, planned_for, origin, destination, driver_id")
        .eq("id", data.id)
        .maybeSingle();
      if (trip?.driver_id) await notifyAssignedDriver(supabase, { ...trip, driver_id: trip.driver_id });
    }
    spec.paths.forEach((p) => revalidatePath(p));
    return ok({ id: data.id }, `${spec.label} created`);
  } catch (e) {
    return fail(e);
  }
}

/** Nothing is deleted. A record is marked void, with a reason, and remains in
 *  the audit trail — see CLAUDE.md on why this must not be softened. */
export async function voidRecord(
  table: CrudTable,
  id: string,
  reason: string,
): Promise<ActionResult> {
  const spec: TableSpec | undefined = TABLES[table];
  if (!spec) return fail(`Unknown record type "${table}"`);
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return fail("Not signed in");
    const { data: me } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (!me) return fail("Not signed in");
    if (isAccountant(me.role) && ACCOUNTANT_LOCKED.has(table)) {
      return fail("You can view this, but you cannot change it");
    }
    if (!canWriteBooks(me.role) && BOOKS_LOCKED.has(table)) {
      return fail("You can view this, but you cannot change it");
    }
    const writer = await loose();
    const { error } = await writer
      .from(table)
      .update({ deleted_at: new Date().toISOString(), void_reason: reason })
      .eq("id", id);
    if (error) throw error;
    spec.paths.forEach((p) => revalidatePath(p));
    return ok(undefined, `${spec.label} voided`);
  } catch (e) {
    return fail(e);
  }
}
