"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ok, fail, type ActionResult } from "@/lib/action-result";
import { isoDate } from "@/lib/format";
import { canInvoice, isOffice } from "@/lib/roles";
import { notifyAssignedDriver } from "@/lib/notify-driver";
/**
 * Advance a trip through its lifecycle.
 *
 * The state machine lives in the database (`advance_trip`), not here: it writes
 * the timestamp, records the event with an actor, recomputes detention from the
 * waiting windows, and moves the vehicle's status and odometer. Doing it in one
 * place means the driver's phone, the office and any future API all produce
 * exactly the same record.
 */
/** Pin or unpin a trip on this person's list. The pin is theirs alone. */
export async function toggleTripPin(tripId: string, pin: boolean): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return fail("Not signed in");
    const { data: profile } = await supabase
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .single();
    if (!profile) return fail("Not signed in");

    if (pin) {
      const { error } = await supabase.from("trip_pins").insert({
        tenant_id: profile.tenant_id,
        profile_id: user.id,
        trip_id: tripId,
      });
      if (error && error.code !== "23505") throw error;
    } else {
      const { error } = await supabase
        .from("trip_pins")
        .delete()
        .eq("profile_id", user.id)
        .eq("trip_id", tripId);
      if (error) throw error;
    }
    revalidatePath("/trips");
    return ok();
  } catch (e) {
    return fail(e);
  }
}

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

const PROPOSAL_FIELDS = [
  "planned_for", "customer_id", "cargo_type", "origin", "destination",
  "distance_km", "weight_tons", "vehicle_id", "trailer_id", "seal_no", "notes",
] as const;

function proposalFrom(values: Record<string, unknown>) {
  const out: Record<string, string | number | null> = {};
  for (const key of PROPOSAL_FIELDS) {
    if (!(key in values)) continue;
    const raw = values[key];
    if (raw === "" || raw === undefined || raw === null) {
      out[key] = null;
      continue;
    }
    if (key === "distance_km" || key === "weight_tons") {
      const n = Number(raw);
      out[key] = Number.isFinite(n) ? n : null;
    } else {
      out[key] = String(raw);
    }
  }
  return out;
}

/** A driver's edit of a live trip. The trip itself stays as it is until the office accepts. */
export async function submitTripChange(
  tripId: string,
  values: Record<string, unknown>,
): Promise<ActionResult<{ id: string }>> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return fail("Not signed in");
    const { data: me } = await supabase
      .from("profiles")
      .select("role, tenant_id")
      .eq("id", user.id)
      .maybeSingle();
    if (me?.role !== "driver") return fail("Only a driver submits a trip change this way");

    const { data: trip } = await supabase
      .from("trips")
      .select("id, awaiting_approval, driver_id, planned_for, customer_id, cargo_type, origin, destination, distance_km, weight_tons, vehicle_id, trailer_id, seal_no, notes")
      .eq("id", tripId)
      .maybeSingle();
    if (!trip) return fail("Trip not found");
    if (trip.awaiting_approval) return fail("This trip is still a draft — edit it directly");

    const proposed = proposalFrom(values);
    for (const key of Object.keys(proposed)) {
      const current = trip[key as keyof typeof trip];
      const next = proposed[key];
      const same = current === null || current === undefined
        ? next === null || next === ""
        : String(current) === String(next);
      if (same) delete proposed[key];
    }
    if (!Object.keys(proposed).length) return fail("Nothing to submit");

    const { error } = await supabase.rpc("submit_trip_change", {
      p_trip: tripId,
      p_proposed: proposed,
    });
    if (error) throw error;
    revalidatePath("/trips");
    revalidatePath(`/trips/${tripId}`);
    return ok({ id: tripId }, "Sent for approval");
  } catch (e) {
    return fail(e);
  }
}

/** Office sets the rate, and the driver's trip becomes a normal job. */
export async function approveTrip(
  tripId: string,
  rate: number,
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return fail("Not signed in");
    const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (!isOffice(me?.role)) return fail("Only the office can approve a trip");
    if (!Number.isFinite(rate) || rate <= 0) return fail("Enter the agreed rate");

    const { error } = await supabase.rpc("approve_driver_trip", { p_trip: tripId, p_rate: rate });
    if (error) throw error;
    const { data: trip } = await supabase
      .from("trips")
      .select("id, tenant_id, trip_no, planned_for, origin, destination, driver_id")
      .eq("id", tripId)
      .maybeSingle();
    if (!trip) return fail("This trip is not waiting for a rate");
    if (trip.driver_id) {
      await notifyAssignedDriver(supabase, { ...trip, driver_id: trip.driver_id });
    }
    revalidatePath("/trips");
    revalidatePath(`/trips/${tripId}`);
    revalidatePath("/");
    return ok(undefined, "Trip approved");
  } catch (e) {
    return fail(e);
  }
}

/** Accept applies the driver's proposal. Reject leaves the trip as it was. */
export async function decideTripChange(
  requestId: string,
  approve: boolean,
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return fail("Not signed in");
    const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (!isOffice(me?.role)) return fail("Only the office can decide a trip change");

    const { data: tripId, error } = await supabase.rpc("decide_trip_change", {
      p_id: requestId,
      p_approve: approve,
    });
    if (error) throw error;

    revalidatePath("/trips");
    if (tripId) revalidatePath(`/trips/${tripId}`);
    return ok(undefined, approve ? "Change approved" : "Change rejected");
  } catch (e) {
    return fail(e);
  }
}

export async function markNotificationsRead(ids: string[]): Promise<ActionResult> {
  try {
    if (!ids.length) return ok();
    const supabase = await createClient();
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .in("id", ids)
      .is("read_at", null);
    if (error) throw error;
    revalidatePath("/trips");
    return ok();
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
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return fail("Not signed in");
    const { data: profile } = await supabase
      .from("profiles")
      .select("tenant_id, role")
      .eq("id", user.id)
      .maybeSingle();
    if (!profile) return fail("Not signed in");
    if (!canInvoice(profile.role)) return fail("You cannot invoice a trip");

    const [
      { data: trips, error: tripErr },
      { data: commercials, error: moneyErr },
      { data: pending, error: pendingErr },
    ] = await Promise.all([
      supabase.from("trips").select("*").in("id", tripIds).is("deleted_at", null),
      supabase.from("trip_commercials").select("trip_id, agreed_rate, detention_charge, other_charges").in("trip_id", tripIds),
      supabase.rpc("pending_trip_changes", { p_ids: tripIds }),
    ]);
    if (tripErr) throw tripErr;
    if (moneyErr) throw moneyErr;
    if (pendingErr) throw pendingErr;
    if (pending?.length) {
      return fail(
        `${pending.join(", ")} has a change from the driver waiting. Approve or reject it before invoicing`,
      );
    }
    if (!trips?.length) return fail("No trips selected");
    const moneyByTrip = new Map((commercials ?? []).map((row) => [row.trip_id, row]));

    const customerId = trips[0].customer_id;
    if (trips.some((t) => t.customer_id !== customerId)) {
      return fail("All trips on one invoice must belong to the same customer");
    }
    const waiting = trips.filter((t) => t.awaiting_approval);
    if (waiting.length) {
      return fail(
        `${waiting.map((t) => t.trip_no).join(", ")} still waiting for a rate, so it cannot be invoiced`,
      );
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

    const subtotal = trips.reduce((a, t) => {
      const money = moneyByTrip.get(t.id);
      return a + Number(money?.agreed_rate ?? 0) + Number(money?.detention_charge ?? 0) + Number(money?.other_charges ?? 0);
    }, 0);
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
      const money = moneyByTrip.get(t.id);
      const base = [
        {
          tenant_id: profile.tenant_id,
          invoice_id: invoice.id,
          trip_id: t.id,
          description: `${t.trip_no} · ${t.origin} → ${t.destination}`,
          quantity: 1,
          unit_price: Number(money?.agreed_rate ?? 0),
          amount: Number(money?.agreed_rate ?? 0),
          sort_order: i * 2,
        },
      ];
      if (Number(money?.detention_charge) > 0) {
        base.push({
          tenant_id: profile.tenant_id,
          invoice_id: invoice.id,
          trip_id: t.id,
          description: `Detention · ${Number(t.detention_hours).toFixed(1)} hrs beyond free time`,
          quantity: 1,
          unit_price: Number(money?.detention_charge),
          amount: Number(money?.detention_charge),
          sort_order: i * 2 + 1,
        });
      }
      return base;
    });
    const { error: lineErr } = await supabase.from("invoice_lines").insert(lines);
    if (lineErr) throw lineErr;

    const { error: stateErr } = await supabase.rpc("mark_trips_invoiced", { p_ids: tripIds });
    if (stateErr) throw stateErr;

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
