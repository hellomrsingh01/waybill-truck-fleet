import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { shortDate } from "./format";

type Client = SupabaseClient<Database>;

/**
 * Tell the assigned driver a trip is theirs. The message carries the trip
 * number, the date, and where it loads and delivers — never the rate.
 * The in-app row is the record; email is best-effort through the local mailbox.
 */
export async function notifyAssignedDriver(
  supabase: Client,
  trip: {
    id: string;
    tenant_id: string;
    trip_no: string;
    planned_for: string | null;
    origin: string;
    destination: string;
    driver_id: string;
  },
) {
  const { data: driver } = await supabase
    .from("drivers")
    .select("profile_id, full_name")
    .eq("id", trip.driver_id)
    .maybeSingle();
  if (!driver?.profile_id) return;

  const when = trip.planned_for ? shortDate(trip.planned_for) : "the planned date";
  const title = `Trip ${trip.trip_no}`;
  const body = `${trip.trip_no} on ${when}: load at ${trip.origin}, deliver to ${trip.destination}.`;

  const { error } = await supabase.from("notifications").insert({
    tenant_id: trip.tenant_id,
    profile_id: driver.profile_id,
    trip_id: trip.id,
    title,
    body,
  });
  if (error) return;

  const { data: profile } = await supabase
    .from("profiles")
    .select("email")
    .eq("id", driver.profile_id)
    .maybeSingle();
  const email = profile?.email;
  if (!email) return;

  const mailpit = process.env.WAYBILL_MAILPIT_URL ?? "http://127.0.0.1:55324";
  await fetch(`${mailpit}/api/v1/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(2500),
    body: JSON.stringify({
      From: { Email: "trips@waybill.test", Name: "Waybill" },
      To: [{ Email: email, Name: driver.full_name }],
      Subject: title,
      Text: body,
    }),
  }).catch(() => undefined);
}
