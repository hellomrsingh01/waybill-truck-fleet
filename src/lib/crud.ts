"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { ok, fail, type ActionResult } from "@/lib/action-result";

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
    label: "Driver",
    paths: ["/drivers", "/"],
    cols: {
      code: "text", full_name: "text", phone: "text", alt_phone: "text",
      nationality: "text", date_of_birth: "date", licence_no: "text",
      licence_classes: "text", join_date: "date", sponsor_entity: "text",
      status: "text", language: "text", base_salary: "num", per_trip_rate: "num",
      per_km_rate: "num", overtime_rate: "num", per_diem: "num",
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
      agreed_rate: "num", card_rate: "num", other_charges: "num", planned_for: "date",
      odo_start: "num", odo_end: "num", empty_km: "num", subcontracted: "bool",
      carrier_cost: "num", pod_path: "text", waybill_path: "text", notes: "text",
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
    paths: ["/fuel", "/"],
    cols: {
      vehicle_id: "uuid", driver_id: "uuid", trip_id: "uuid", filled_at: "ts",
      litres: "num", unit_price: "num", amount: "num", odometer: "num",
      station: "text", receipt_path: "text",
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

async function tenantId() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  // Row level security lets a user see every profile in their own tenant, so
  // this must be scoped to them — an unfiltered .single() matches all of them
  // and fails.
  const { data } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .single();
  return data?.tenant_id ?? null;
}

export async function saveRecord(
  table: CrudTable,
  values: Record<string, unknown>,
  id?: string,
): Promise<ActionResult<{ id: string }>> {
  const spec: TableSpec | undefined = TABLES[table];
  if (!spec) return fail(`Unknown record type "${table}"`);

  try {
    const supabase = await loose();
    const payload = clean(table, values);

    if (id) {
      const { data, error } = await supabase
        .from(table)
        .update(payload)
        .eq("id", id)
        .select("id")
        .single();
      if (error) throw error;
      spec.paths.forEach((p) => revalidatePath(p));
      return ok({ id: data.id }, `${spec.label} updated`);
    }

    const tenant = await tenantId();
    if (!tenant) return fail("Could not resolve your company — try signing in again");

    const { data, error } = await supabase
      .from(table)
      .insert({ ...payload, tenant_id: tenant })
      .select("id")
      .single();
    if (error) throw error;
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
    const supabase = await loose();
    const { error } = await supabase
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
