"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { approveTrip, decideTripChange, markNotificationsRead } from "./actions";

export function ApproveTripButton({ tripId, tripNo }: { tripId: string; tripNo: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [rate, setRate] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    const res = await approveTrip(tripId, Number(rate));
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setOpen(false);
    toast.success(`${tripNo} approved`);
    router.refresh();
  }

  return (
    <>
      <Button size="sm" variant="primary" onClick={() => setOpen(true)}>
        Approve
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={`Approve ${tripNo}`}
        description="Set the agreed rate. The driver is told the trip is theirs, without the figure."
        error={error}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="primary" onClick={submit} disabled={busy}>
              {busy ? "Saving…" : "Approve trip"}
            </Button>
          </>
        }
      >
        <label className="block text-[0.82rem]">
          <span className="mb-1.5 block font-medium">Agreed rate</span>
          <input
            inputMode="decimal"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            className="h-9 w-full rounded-md border bg-[var(--surface)] px-3 text-[0.9rem]"
            placeholder="0.00"
          />
        </label>
      </Modal>
    </>
  );
}

export function ReviewChangeButton({
  requestId,
  tripNo,
  lines,
}: {
  requestId: string;
  tripNo: string;
  lines: { label: string; from: string; to: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function decide(approve: boolean) {
    setBusy(true);
    setError(null);
    const res = await decideTripChange(requestId, approve);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setOpen(false);
    toast.success(approve ? `${tripNo} updated` : `${tripNo} left as it was`);
    router.refresh();
  }

  return (
    <>
      <Button size="sm" variant="primary" onClick={() => setOpen(true)}>
        Review
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={`Review ${tripNo}`}
        description="Approving replaces the job with what the driver asked. The rate stays as it is."
        error={error}
        footer={
          <>
            <Button variant="secondary" onClick={() => decide(false)} disabled={busy}>
              Reject
            </Button>
            <Button variant="primary" onClick={() => decide(true)} disabled={busy}>
              {busy ? "Saving…" : "Approve change"}
            </Button>
          </>
        }
      >
        <ul className="flex flex-col gap-2 text-[0.84rem]">
          {lines.map((line) => (
            <li key={line.label} className="rounded-md border px-3 py-2">
              <span className="block text-[0.72rem] text-[var(--text-faint)]">{line.label}</span>
              <span className="text-[var(--text-soft)]">{line.from}</span>
              <span className="mx-1.5 text-[var(--text-faint)]">→</span>
              <span className="font-medium">{line.to}</span>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}

export function TripNotices({
  items,
}: {
  items: { id: string; title: string; body: string }[];
}) {
  const key = items.map((item) => item.id).join();
  const [seen, setSeen] = React.useState(key);
  const [hidden, setHidden] = React.useState(false);
  if (seen !== key) {
    setSeen(key);
    setHidden(false);
  }
  if (hidden || items.length === 0) return null;

  async function dismiss() {
    await markNotificationsRead(items.map((item) => item.id));
    setHidden(true);
  }

  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-lg border bg-brand-50 px-4 py-3 dark:bg-brand-900/30">
      <ul className="flex flex-col gap-1 text-[0.84rem]">
        {items.map((item) => (
          <li key={item.id}>
            <span className="font-medium">{item.title}.</span> {item.body}
          </li>
        ))}
      </ul>
      <Button size="sm" variant="secondary" onClick={dismiss}>
        Got it
      </Button>
    </div>
  );
}
