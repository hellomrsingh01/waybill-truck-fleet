"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ok, fail, type ActionResult } from "@/lib/action-result";
import { isoDate } from "@/lib/format";

/**
 * Advance a trip through its lifecycle.
 *
 * The state machine lives in the database (`advance_trip`), not here: it writes
 * the timestamp, records the event with an actor, recomputes detention from the
 * waiting windows, and moves the vehicle's status and odometer. Doing it in one
 * place means the driver's phone, the office and any future API all produce
 * exactly the same record.
 */
export async function advanceTrip(
  tripId: string,
  to: string,
  note?: string,
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("advance_trip", {
      p_trip_id: tripId,
      p_to: to as never,
      p_note: note ?? undefined,
    });
    if (error) throw error;
    revalidatePath("/trips");
    revalidatePath(`/trips/${tripId}`);
    revalidatePath("/");
    return ok(undefined, "Trip updated");
  } catch (e) {
    return fail(e);
  }
}

/** Assignment guardrails: refuse a truck or driver whose papers have lapsed.
 *  The check runs before the write so the office sees why, rather than
 *  discovering it at a checkpoint. */
export async function checkAssignable(
  vehicleId: string | null,
  driverId: string | null,
): Promise<ActionResult<{ warnings: string[] }>> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("document_expiries")
      .select("doc_type, subject, state, vehicle_id, driver_id")
      .eq("state", "expired");

    const warnings = (data ?? [])
      .filter((d) => (vehicleId && d.vehicle_id === vehicleId) || (driverId && d.driver_id === driverId))
      .map((d) => `${d.subject}: ${d.doc_type} has expired`);

    return ok({ warnings });
  } catch (e) {
    return fail(e);
  }
}

/** Raise an invoice from one or more delivered trips. The POD gate is enforced
 *  by a database trigger when the invoice is sent, so a trip with no proof of
 *  delivery cannot quietly become a bill. */
export async function invoiceTrips(tripIds: string[]): Promise<ActionResult<{ id: string }>> {
  try {
    const supabase = await createClient();
    const { data: profile } = await supabase.from("profiles").select("tenant_id").single();
    if (!profile) return fail("Not signed in");

    const { data: trips, error: tripErr } = await supabase
      .from("trips")
      .select("*")
      .in("id", tripIds)
      .is("deleted_at", null);
    if (tripErr) throw tripErr;
    if (!trips?.length) return fail("No trips selected");

    const customerId = trips[0].customer_id;
    if (trips.some((t) => t.customer_id !== customerId)) {
      return fail("All trips on one invoice must belong to the same customer");
    }
    const missingPod = trips.filter((t) => !t.pod_path);
    if (missingPod.length) {
      return fail(
        `${missingPod.length} trip(s) have no proof of delivery attached: ${missingPod
          .map((t) => t.trip_no)
          .join(", ")}`,
      );
    }

    const [{ data: tenant }, { data: customer }, { count }] = await Promise.all([
      supabase.from("tenants").select("tax_rate").single(),
      supabase.from("customers").select("payment_terms_days").eq("id", customerId).single(),
      supabase.from("invoices").select("id", { count: "exact", head: true }),
    ]);

    const subtotal = trips.reduce(
      (a, t) =>
        a + Number(t.agreed_rate ?? 0) + Number(t.detention_charge ?? 0) + Number(t.other_charges ?? 0),
      0,
    );
    const taxRate = Number(tenant?.tax_rate ?? 0);
    const taxAmount = Math.round(subtotal * (taxRate / 100) * 100) / 100;
    const terms = Number(customer?.payment_terms_days ?? 30);
    const issued = new Date();
    const due = new Date(issued.getTime() + terms * 86400000);
    const seq = String((count ?? 0) + 1).padStart(4, "0");

    const { data: invoice, error: invErr } = await supabase
      .from("invoices")
      .insert({
        tenant_id: profile.tenant_id,
        invoice_no: `INV-${issued.toISOString().slice(2, 4)}${String(issued.getMonth() + 1).padStart(2, "0")}-${seq}`,
        customer_id: customerId,
        issued_on: isoDate(issued),
        due_on: isoDate(due),
        subtotal,
        tax_rate: taxRate,
        tax_amount: taxAmount,
        total: subtotal + taxAmount,
        status: "draft",
      })
      .select("id")
      .single();
    if (invErr) throw invErr;

    const lines = trips.flatMap((t, i) => {
      const base = [
        {
          tenant_id: profile.tenant_id,
          invoice_id: invoice.id,
          trip_id: t.id,
          description: `${t.trip_no} · ${t.origin} → ${t.destination}`,
          quantity: 1,
          unit_price: Number(t.agreed_rate ?? 0),
          amount: Number(t.agreed_rate ?? 0),
          sort_order: i * 2,
        },
      ];
      if (Number(t.detention_charge) > 0) {
        base.push({
          tenant_id: profile.tenant_id,
          invoice_id: invoice.id,
          trip_id: t.id,
          description: `Detention · ${Number(t.detention_hours).toFixed(1)} hrs beyond free time`,
          quantity: 1,
          unit_price: Number(t.detention_charge),
          amount: Number(t.detention_charge),
          sort_order: i * 2 + 1,
        });
      }
      return base;
    });
    const { error: lineErr } = await supabase.from("invoice_lines").insert(lines);
    if (lineErr) throw lineErr;

    await supabase.from("trips").update({ state: "invoiced" }).in("id", tripIds);

    revalidatePath("/invoices");
    revalidatePath("/trips");
    return ok({ id: invoice.id }, `Invoice raised for ${trips.length} trip(s)`);
  } catch (e) {
    return fail(e);
  }
}

/** Send a draft invoice. The POD gate fires here, in the database. */
export async function sendInvoice(id: string): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { error } = await supabase
      .from("invoices")
      .update({ status: "sent", sent_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw error;
    revalidatePath("/invoices");
    return ok(undefined, "Invoice sent");
  } catch (e) {
    return fail(e);
  }
}
