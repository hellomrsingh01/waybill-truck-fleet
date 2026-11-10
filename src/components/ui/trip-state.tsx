import { Badge, type Tone } from "./primitives";

export const TRIP_STATES = [
  "created", "assigned", "accepted", "at_loading", "loaded", "in_transit",
  "at_unloading", "delivered", "pod_uploaded", "verified", "invoiced", "paid",
] as const;

export type TripState = (typeof TRIP_STATES)[number] | "cancelled";

export const STATE_LABEL: Record<string, string> = {
  created: "Created",
  assigned: "Assigned",
  accepted: "Accepted",
  at_loading: "At loading",
  loaded: "Loaded",
  in_transit: "In transit",
  at_unloading: "At unloading",
  delivered: "Delivered",
  pod_uploaded: "POD uploaded",
  verified: "Verified",
  invoiced: "Invoiced",
  paid: "Paid",
  cancelled: "Cancelled",
};

const STATE_TONE: Record<string, Tone> = {
  created: "neutral",
  assigned: "neutral",
  accepted: "brand",
  at_loading: "warn",
  loaded: "brand",
  in_transit: "brand",
  at_unloading: "warn",
  delivered: "good",
  pod_uploaded: "good",
  verified: "good",
  invoiced: "brand",
  paid: "good",
  cancelled: "crit",
};

/** States where the truck is out on the road right now. */
export const LIVE_STATES = [
  "assigned", "accepted", "at_loading", "loaded", "in_transit", "at_unloading",
] as const satisfies readonly TripState[];

export function TripStateBadge({ state }: { state: string }) {
  const live = (LIVE_STATES as readonly string[]).includes(state);
  return (
    <Badge tone={STATE_TONE[state] ?? "neutral"} dot={live}>
      {STATE_LABEL[state] ?? state}
    </Badge>
  );
}

/** A driver runs the job up to proof of delivery; verifying, invoicing and
 *  payment are the office's. `advance_trip` enforces the same line. */
export function driverMayAdvance(state: string) {
  const i = (TRIP_STATES as readonly string[]).indexOf(state);
  return i >= 0 && i < TRIP_STATES.indexOf("pod_uploaded");
}

export function stateIndex(s: string) {
  const i = (TRIP_STATES as readonly string[]).indexOf(s);
  return i < 0 ? 0 : i;
}
