"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/primitives";
import { PLANS, defaultVehicleLimit, PLAN_ENTITLEMENTS } from "@/lib/plans";
import { USER_ROLES } from "@/lib/roles";
import { updateTenantPlan, setTenantUserRole, cancelTenant } from "../../actions";

const INPUT =
  "h-9 w-full rounded-md border bg-[var(--surface)] px-2.5 text-[0.875rem] outline-none transition-colors focus:border-brand-400";

export function PlanForm({
  tenantId,
  plan,
  vehicleLimit,
}: {
  tenantId: string;
  plan: string;
  vehicleLimit: number;
}) {
  const router = useRouter();
  const [p, setP] = React.useState(plan);
  const [limit, setLimit] = React.useState(String(vehicleLimit));
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  /* Resync when the server sends a different plan — after `router.refresh()`,
     or when this form is reused for another tenant. Adjusting state during
     render is the supported way to react to a changed prop; in an effect it
     paints one frame showing the previous plan, and trips
     react-hooks/set-state-in-effect. Same pattern as EntityForm's `wasOpen`. */
  const [synced, setSynced] = React.useState({ plan, vehicleLimit });
  if (synced.plan !== plan || synced.vehicleLimit !== vehicleLimit) {
    setSynced({ plan, vehicleLimit });
    setP(plan);
    setLimit(String(vehicleLimit));
  }

  function onPlanChange(next: string) {
    setP(next);
    setLimit(String(defaultVehicleLimit(next)));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await updateTenantPlan(tenantId, p, limit, reason);
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.message ?? "Plan updated");
    setReason("");
    router.refresh();
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <label className="flex flex-col">
        <span className="eyebrow mb-1">Plan</span>
        <select value={p} onChange={(e) => onPlanChange(e.target.value)} className={INPUT}>
          {PLANS.map((key) => (
            <option key={key} value={key}>
              {PLAN_ENTITLEMENTS[key].label} — {PLAN_ENTITLEMENTS[key].vehicleLimit} vehicles default
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col">
        <span className="eyebrow mb-1">Vehicle limit</span>
        <input
          type="number"
          min={1}
          value={limit}
          onChange={(e) => setLimit(e.target.value)}
          className={INPUT}
        />
      </label>
      <label className="flex flex-col">
        <span className="eyebrow mb-1">Reason (optional)</span>
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Upgraded after invoice paid"
          className={INPUT}
        />
      </label>
      <Button type="submit" variant="primary" disabled={busy} className="self-start">
        {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
        Save plan
      </Button>
    </form>
  );
}

export function RoleEditor({
  tenantId,
  profileId,
  role,
  disabled,
}: {
  tenantId: string;
  profileId: string;
  role: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  async function onChange(next: string) {
    if (next === role) return;
    setBusy(true);
    const res = await setTenantUserRole(tenantId, profileId, next);
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.message ?? "Role updated");
    router.refresh();
  }

  return (
    <select
      value={role}
      disabled={disabled || busy}
      onChange={(e) => void onChange(e.target.value)}
      className="h-8 rounded-md border bg-[var(--surface)] px-2 text-[0.8rem] outline-none focus:border-brand-400 disabled:opacity-50"
    >
      {USER_ROLES.map((r) => (
        <option key={r} value={r}>{r}</option>
      ))}
    </select>
  );
}

export function CancelButton({
  tenantId,
  name,
}: {
  tenantId: string;
  name: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function run() {
    setBusy(true);
    const res = await cancelTenant(tenantId, reason);
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.message ?? "Cancelled");
    setOpen(false);
    router.push("/admin");
    router.refresh();
  }

  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
        <Trash2 className="size-3.5" /> Cancel company
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={`Cancel ${name}`}
        wide={false}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Keep</Button>
            <Button variant="danger" onClick={run} disabled={busy || reason.trim().length < 4}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Cancel company
            </Button>
          </>
        }
      >
        <p className="mb-3 text-[0.85rem] text-[var(--text-soft)]">
          This is a soft cancel — every trip, invoice and audit line stays. People cannot
          sign in. The subdomain is released so you can provision the same trading name
          again as a new company. This reason is written into{" "}
          <strong className="text-[var(--text)]">their audit trail</strong> under your name.
        </p>
        <label className="flex flex-col">
          <span className="eyebrow mb-1">Reason</span>
          <input
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Customer churned — contract ended"
            className={INPUT}
          />
        </label>
      </Modal>
    </>
  );
}
