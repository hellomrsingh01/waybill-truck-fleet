"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, ArrowRight, Ban, FileCheck2, FileText } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { TRIP_STATES, STATE_LABEL } from "@/components/ui/trip-state";
import { advanceTrip, invoiceTrips } from "./actions";

const INVOICEABLE = new Set(["delivered", "pod_uploaded", "verified"]);

/** What the person looking at this trip would do next, and nothing else.
 *  A dispatch screen with twelve buttons is a screen nobody uses. */
function nextState(current: string): string | null {
  const i = (TRIP_STATES as readonly string[]).indexOf(current);
  if (i < 0 || i >= TRIP_STATES.length - 1) return null;
  return TRIP_STATES[i + 1];
}

const NEEDS_NOTE: Record<string, string> = {
  pod_uploaded: "Reference for the signed delivery note",
  cancelled: "Why this trip was cancelled",
};

export function AdvanceButton({
  tripId,
  state,
  size = "sm",
  variant = "primary",
}: {
  tripId: string;
  state: string;
  size?: "sm" | "md";
  variant?: "primary" | "secondary";
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [asking, setAsking] = React.useState(false);
  const [note, setNote] = React.useState("");

  const next = nextState(state);
  if (!next || state === "cancelled") return null;

  async function run(value?: string) {
    setBusy(true);
    const res = await advanceTrip(tripId, next!, value);
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error, { duration: 6000 });
      return;
    }
    setAsking(false);
    setNote("");
    toast.success(`Moved to ${STATE_LABEL[next!]}`);
    router.refresh();
  }

  const prompt = NEEDS_NOTE[next];

  return (
    <>
      <Button
        size={size}
        variant={variant}
        disabled={busy}
        onClick={() => (prompt ? setAsking(true) : run())}
      >
        {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
        {next === "pod_uploaded" ? <FileCheck2 className="size-3.5" /> : null}
        {STATE_LABEL[next]}
        {!prompt ? <ArrowRight className="size-3.5" /> : null}
      </Button>

      <Modal
        open={asking}
        onOpenChange={setAsking}
        title={STATE_LABEL[next]}
        wide={false}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAsking(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => run(note)} disabled={busy}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Confirm
            </Button>
          </>
        }
      >
        <label className="flex flex-col">
          <span className="eyebrow mb-1">{prompt}</span>
          <input
            id="advance-note"
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="pod/TR-2609-0064.jpg"
            className="h-9 w-full rounded-md border bg-[var(--surface)] px-2.5 text-[0.875rem] outline-none transition-colors focus:border-brand-400"
          />
          <span className="mt-1.5 text-[0.75rem] text-[var(--text-faint)]">
            Once proof of delivery is on file the trip can be invoiced. Without it, the invoice is
            refused.
          </span>
        </label>
      </Modal>
    </>
  );
}

/** Raise an invoice from a delivered trip. The accountant's one write here. */
export function InvoiceButton({
  tripId,
  state,
  size = "sm",
}: {
  tripId: string;
  state: string;
  size?: "sm" | "md";
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  if (!INVOICEABLE.has(state)) return null;

  return (
    <Button
      size={size}
      variant="primary"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const res = await invoiceTrips([tripId]);
        setBusy(false);
        if (!res.ok) {
          toast.error(res.error, { duration: 7000 });
          return;
        }
        toast.success(res.message ?? "Invoice raised");
        router.refresh();
      }}
    >
      {busy ? <Loader2 className="size-3.5 animate-spin" /> : <FileText className="size-3.5" />}
      Invoice
    </Button>
  );
}

export function CancelTripButton({ tripId, state }: { tripId: string; state: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  if (["paid", "invoiced", "cancelled"].includes(state)) return null;

  async function run() {
    if (reason.trim().length < 4) {
      toast.error("Give a reason — it stays on the record.");
      return;
    }
    setBusy(true);
    const res = await advanceTrip(tripId, "cancelled", reason.trim());
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setOpen(false);
    toast.success("Trip cancelled");
    router.refresh();
  }

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <Ban className="size-3.5" />
        Cancel trip
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Cancel this trip"
        wide={false}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Keep it
            </Button>
            <Button variant="danger" onClick={run} disabled={busy}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Cancel trip
            </Button>
          </>
        }
      >
        <label className="flex flex-col">
          <span className="eyebrow mb-1">Reason</span>
          <textarea
            id="cancel-reason"
            rows={3}
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Customer postponed the collection"
            className="w-full rounded-md border bg-[var(--surface)] px-2.5 py-2 text-[0.875rem] outline-none transition-colors focus:border-brand-400"
          />
          <span className="mt-1.5 text-[0.75rem] text-[var(--text-faint)]">
            The trip stays in the record as cancelled, with this reason and your name.
          </span>
        </label>
      </Modal>
    </>
  );
}
