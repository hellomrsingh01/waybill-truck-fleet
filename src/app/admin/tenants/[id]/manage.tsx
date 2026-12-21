"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Trash2, KeyRound, RefreshCw, Eye, EyeOff, Copy, Check } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/primitives";
import { PLANS, defaultVehicleLimit, PLAN_ENTITLEMENTS } from "@/lib/plans";
import { USER_ROLES } from "@/lib/roles";
import {
  updateTenantPlan,
  setTenantUserRole,
  cancelTenant,
  resetTenantUserPassword,
} from "../../actions";
import { MIN_OWNER_PASSWORD } from "../../limits";
import { generatePassword } from "@/lib/password";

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

/**
 * Set a new password for one person at this company.
 *
 * The operator has to be able to read what they just set — they are about to
 * read it down a phone — so on success the dialog stays open and shows it
 * once, rather than closing and losing it. It is never stored anywhere but
 * the auth table's hash, and it stops working the moment the customer picks
 * their own, which the app forces at their next sign-in.
 */
export function PasswordResetButton({
  tenantId,
  profileId,
  name,
  email,
}: {
  tenantId: string;
  profileId: string;
  name: string;
  email: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pw, setPw] = React.useState("");
  const [reveal, setReveal] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  // Clear the previous person's value when the dialog opens. Done in render
  // rather than an effect, as everywhere else in this codebase.
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setPw("");
      setReveal(false);
      setError(null);
      setDone(null);
      setCopied(false);
    }
  }

  async function run() {
    if (pw.length < MIN_OWNER_PASSWORD) {
      setError(`The password needs at least ${MIN_OWNER_PASSWORD} characters.`);
      return;
    }
    setBusy(true);
    setError(null);
    const res = await resetTenantUserPassword(tenantId, profileId, pw);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setDone(pw);
    toast.success(res.message ?? "Password set");
    router.refresh();
  }

  async function copy() {
    if (!done) return;
    try {
      await navigator.clipboard.writeText(done);
      setCopied(true);
    } catch {
      // Clipboard needs a secure context; the value is on screen either way.
      setError("Could not reach the clipboard — copy it from the box above.");
    }
  }

  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
        <KeyRound className="size-3.5" /> Reset password
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={done ? `New password for ${name}` : `Reset password for ${name}`}
        wide={false}
        error={error}
        footer={
          done ? (
            <Button variant="primary" onClick={() => setOpen(false)}>Done</Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button
                variant="danger"
                onClick={run}
                disabled={busy || pw.length < MIN_OWNER_PASSWORD}
              >
                {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Set password
              </Button>
            </>
          )
        }
      >
        {done ? (
          <>
            <p className="mb-3 text-[0.85rem] text-[var(--text-soft)]">
              Give this to {name} now — it is not stored anywhere and this is the only
              time it is shown. They will be held at the change-password screen until
              they choose their own, after which this one stops working.
            </p>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-md border bg-[var(--surface-sunk)] px-2.5 py-2 font-mono text-[0.9rem]">
                {done}
              </code>
              <Button variant="secondary" onClick={copy}>
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="mb-3 text-[0.85rem] text-[var(--text-soft)]">
              For when {email ?? name} is locked out and the reset email is not getting
              through. They are held at the change-password screen until they pick their
              own, so this password stops working the moment they sign in. The line
              written into{" "}
              <strong className="text-[var(--text)]">their audit trail</strong> records
              that you set one — never what it was.
            </p>
            <label className="flex flex-col">
              <span className="eyebrow mb-1">New password</span>
              <div className="flex gap-2">
                <div className="relative min-w-0 flex-1">
                  <input
                    autoFocus
                    type={reveal ? "text" : "password"}
                    autoComplete="new-password"
                    value={pw}
                    onChange={(e) => setPw(e.target.value)}
                    className={`${INPUT} pr-9`}
                  />
                  <button
                    type="button"
                    onClick={() => setReveal((v) => !v)}
                    aria-label={reveal ? "Hide password" : "Show password"}
                    className="absolute right-1 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded text-[var(--text-faint)] transition-colors hover:text-[var(--text)]"
                  >
                    {reveal ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  </button>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setPw(generatePassword());
                    setReveal(true);
                  }}
                >
                  <RefreshCw className="size-3.5" /> Generate
                </Button>
              </div>
              <span className="mt-1 text-[0.72rem] text-[var(--text-faint)]">
                At least {MIN_OWNER_PASSWORD} characters.
              </span>
            </label>
          </>
        )}
      </Modal>
    </>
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
