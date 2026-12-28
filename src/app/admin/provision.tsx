"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Loader2, Ban, Play, Send, Eye, EyeOff, RefreshCw, Mail, KeyRound, RotateCcw } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/primitives";
import { provisionTenant, setTenantStatus, resendOwnerInvite, restoreTenant } from "./actions";
import { PLANS, PLAN_ENTITLEMENTS, defaultVehicleLimit } from "@/lib/plans";
import { MIN_OWNER_PASSWORD } from "./limits";
import { generatePassword } from "@/lib/password";

const INPUT =
  "h-9 w-full rounded-md border bg-[var(--surface)] px-2.5 text-[0.875rem] outline-none transition-colors focus:border-brand-400";

function Field({
  label, hint, children,
}: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col">
      <span className="eyebrow mb-1">{label}</span>
      {children}
      {hint ? <span className="mt-1 text-[0.72rem] text-[var(--text-faint)]">{hint}</span> : null}
    </label>
  );
}

function ModeCard({
  on, onClick, icon, title, body,
}: {
  on: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-md border p-2.5 text-left transition-colors ${
        on ? "border-brand-400 bg-brand-50 dark:bg-brand-900/30" : "hover:bg-[var(--surface-sunk)]"
      }`}
    >
      <span className="flex items-center gap-1.5 text-[0.82rem] font-medium">
        {icon} {title}
      </span>
      <span className="mt-0.5 block text-[0.72rem] leading-snug text-[var(--text-faint)]">
        {body}
      </span>
    </button>
  );
}

export function ProvisionButton({
  countries,
  rootDomain,
}: {
  countries: { code: string; label: string; currency: string; tax_label: string; tax_rate: number }[];
  rootDomain: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [reveal, setReveal] = React.useState(false);
  const [f, setF] = React.useState({
    name: "", legal_name: "", slug: "", country: "AE",
    admin_name: "", admin_email: "",
    owner_mode: "invite" as "invite" | "password",
    admin_password: "",
    plan: "trial",
    vehicle_limit: String(defaultVehicleLimit("trial")),
  });

  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setF({ name: "", legal_name: "", slug: "", country: "AE",
             admin_name: "", admin_email: "", owner_mode: "invite",
             admin_password: "", plan: "trial",
             vehicle_limit: String(defaultVehicleLimit("trial")) });
      setReveal(false);
      setError(null);
    }
  }

  const template = countries.find((c) => c.code === f.country);

  function setName(name: string) {
    // Suggest a subdomain from the trading name, but let it be overridden.
    const suggested = name.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24);
    setF((s) => ({ ...s, name, slug: s.slug || suggested }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (f.owner_mode === "password" && f.admin_password.length < MIN_OWNER_PASSWORD) {
      setError(`The owner password needs at least ${MIN_OWNER_PASSWORD} characters.`);
      return;
    }
    setBusy(true);
    setError(null);
    const res = await provisionTenant(f);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    toast.success(res.message ?? "Company created");
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)}>
        <Plus className="size-3.5" /> Add company
      </Button>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Put a company on the platform"
        description="Creates the tenant, seeds its chart of accounts and country defaults, and invites the first owner."
        wide
        error={error}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" form="provision-form" variant="primary" disabled={busy}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Create company
            </Button>
          </>
        }
      >
        <form id="provision-form" onSubmit={submit} className="flex flex-col gap-5">
          <fieldset>
            <legend className="eyebrow mb-2.5 w-full border-b pb-1.5">Company</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Trading name">
                <input id="p-name" required value={f.name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Gulf Line Cargo" className={INPUT} />
              </Field>
              <Field label="Legal name">
                <input id="p-legal" value={f.legal_name}
                  onChange={(e) => setF((s) => ({ ...s, legal_name: e.target.value }))}
                  placeholder="Gulf Line Cargo LLC" className={INPUT} />
              </Field>
              <Field
                label="Subdomain"
                hint={`They will sign in at ${f.slug || "company"}.${rootDomain}. It cannot be changed later — every invite and installed driver app points at it.`}
              >
                <input id="p-slug" required value={f.slug}
                  onChange={(e) => setF((s) => ({ ...s, slug: e.target.value.toLowerCase() }))}
                  placeholder="gulfline" className={INPUT} />
              </Field>
              <Field
                label="Country"
                hint={template ? `${template.currency} · ${template.tax_label} at ${template.tax_rate}% · document types seeded to match` : undefined}
              >
                <select id="p-country" value={f.country}
                  onChange={(e) => setF((s) => ({ ...s, country: e.target.value }))}
                  className={INPUT}>
                  {countries.map((c) => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                </select>
              </Field>
            </div>
          </fieldset>

          <fieldset>
            <legend className="eyebrow mb-2.5 w-full border-b pb-1.5">First owner</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name">
                <input id="p-admin-name" required value={f.admin_name}
                  onChange={(e) => setF((s) => ({ ...s, admin_name: e.target.value }))}
                  placeholder="Yusuf Haddad" className={INPUT} />
              </Field>
              <Field label="Email">
                <input id="p-admin-email" type="email" required value={f.admin_email}
                  onChange={(e) => setF((s) => ({ ...s, admin_email: e.target.value }))}
                  placeholder="owner@gulfline.ae" className={INPUT} />
              </Field>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <ModeCard
                on={f.owner_mode === "invite"}
                onClick={() => setF((s) => ({ ...s, owner_mode: "invite" }))}
                icon={<Mail className="size-3.5" />}
                title="Email an invitation"
                body="They choose their own password. You never see it."
              />
              <ModeCard
                on={f.owner_mode === "password"}
                onClick={() => setF((s) => ({ ...s, owner_mode: "password" }))}
                icon={<KeyRound className="size-3.5" />}
                title="Set a password now"
                body="For handing the account over on a call. They must change it at first sign-in."
              />
            </div>

            {f.owner_mode === "password" ? (
              <div className="mt-3">
                <Field
                  label="Owner password"
                  hint={`At least ${MIN_OWNER_PASSWORD} characters. They are held at the change-password screen until they pick their own, so this one stops working the moment they sign in.`}
                >
                  <div className="flex gap-2">
                    <div className="relative min-w-0 flex-1">
                      <input
                        id="p-admin-password"
                        type={reveal ? "text" : "password"}
                        autoComplete="new-password"
                        value={f.admin_password}
                        onChange={(e) => setF((s) => ({ ...s, admin_password: e.target.value }))}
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
                        setF((s) => ({ ...s, admin_password: generatePassword() }));
                        setReveal(true);
                      }}
                    >
                      <RefreshCw className="size-3.5" /> Generate
                    </Button>
                  </div>
                </Field>
              </div>
            ) : null}
          </fieldset>

          <fieldset>
            <legend className="eyebrow mb-2.5 w-full border-b pb-1.5">Plan</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Plan" hint="Each plan unlocks a different set of modules — see Manage after create.">
                <select id="p-plan" value={f.plan}
                  onChange={(e) => {
                    const plan = e.target.value;
                    setF((s) => ({
                      ...s,
                      plan,
                      vehicle_limit: String(defaultVehicleLimit(plan)),
                    }));
                  }}
                  className={INPUT}>
                  {PLANS.map((p) => (
                    <option key={p} value={p}>
                      {PLAN_ENTITLEMENTS[p].label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Vehicle limit" hint="Drivers and office users are always unlimited. Defaults from the plan.">
                <input id="p-limit" type="number" min={1} value={f.vehicle_limit}
                  onChange={(e) => setF((s) => ({ ...s, vehicle_limit: e.target.value }))}
                  className={INPUT} />
              </Field>
            </div>
          </fieldset>
        </form>
      </Modal>
    </>
  );
}

export function StatusButton({
  tenantId, name, status,
}: { tenantId: string; name: string; status: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const suspending = status === "active";

  async function run() {
    setBusy(true);
    const res = await setTenantStatus(tenantId, suspending ? "suspended" : "active", reason);
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setOpen(false);
    setReason("");
    toast.success(res.message ?? "Updated");
    router.refresh();
  }

  return (
    <>
      <Button size="sm" variant={suspending ? "ghost" : "secondary"} onClick={() => setOpen(true)}>
        {suspending ? <Ban className="size-3.5" /> : <Play className="size-3.5" />}
        {suspending ? "Suspend" : "Reactivate"}
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={suspending ? `Suspend ${name}` : `Reactivate ${name}`}
        wide={false}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant={suspending ? "danger" : "primary"} onClick={run} disabled={busy}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
              {suspending ? "Suspend" : "Reactivate"}
            </Button>
          </>
        }
      >
        <p className="mb-3 text-[0.85rem] text-[var(--text-soft)]">
          {suspending
            ? "Their data is untouched — nobody at the company will be able to sign in until you reactivate them."
            : "Their people will be able to sign in again immediately."}{" "}
          This reason is written into <strong className="text-[var(--text)]">their own audit trail</strong> under your name.
        </p>
        <label className="flex flex-col">
          <span className="eyebrow mb-1">Reason</span>
          <input id="status-reason" autoFocus value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={suspending ? "Subscription unpaid for 60 days" : "Account settled"}
            className={INPUT} />
        </label>
      </Modal>
    </>
  );
}

/**
 * Bring a cancelled company back.
 *
 * The subdomain is the whole reason this needs a dialog rather than a single
 * click: cancelling released it, so restoring has to claim an address again,
 * and the old one may since have been sold. It is prefilled with the trading
 * name the cancel took away and can be edited if that name is gone.
 */
export function RestoreButton({
  tenantId,
  name,
  slug,
  rootDomain,
}: {
  tenantId: string;
  name: string;
  slug: string;
  rootDomain: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [want, setWant] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Cancel appended `-x-<8 hex>` to free the trading name; strip it to offer
  // the original back.
  const suggested = slug.replace(/-x-[a-f0-9]+$/, "");

  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setWant(suggested);
      setReason("");
      setError(null);
    }
  }

  async function run() {
    setBusy(true);
    setError(null);
    const res = await restoreTenant(tenantId, want, reason);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    toast.success(res.message ?? "Company restored");
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button size="sm" variant="primary" onClick={() => setOpen(true)}>
        <RotateCcw className="size-3.5" /> Restore company
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={`Restore ${name}`}
        wide={false}
        error={error}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={run}
              disabled={busy || reason.trim().length < 4 || !want.trim()}
            >
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Restore company
            </Button>
          </>
        }
      >
        <p className="mb-3 text-[0.85rem] text-[var(--text-soft)]">
          Their people will be able to sign in again immediately — every trip, invoice
          and audit line is still there, untouched by the cancel. Cancelling released
          the subdomain, so it has to be claimed again below. This reason is written
          into <strong className="text-[var(--text)]">their own audit trail</strong>{" "}
          under your name.
        </p>
        <div className="flex flex-col gap-3">
          <Field
            label="Subdomain"
            hint={`They will sign in at ${want || "company"}.${rootDomain}. If another company took this name while they were cancelled, pick a different one.`}
          >
            <input
              autoFocus
              value={want}
              onChange={(e) => setWant(e.target.value.toLowerCase())}
              placeholder={suggested}
              className={INPUT}
            />
          </Field>
          <Field label="Reason">
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Cancelled in error — customer still trading"
              className={INPUT}
            />
          </Field>
        </div>
      </Modal>
    </>
  );
}

export function InviteButton({ tenantId }: { tenantId: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function run() {
    setBusy(true);
    const res = await resendOwnerInvite(tenantId, email, name);
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setOpen(false);
    toast.success(res.message ?? "Invitation sent");
    router.refresh();
  }

  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        <Send className="size-3.5" /> Invite owner
      </Button>
      <Modal
        open={open} onOpenChange={setOpen} title="Invite an owner" wide={false}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={run} disabled={busy || !email || !name}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : null} Send
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <Field label="Name">
            <input id="inv-name" value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
          </Field>
          <Field label="Email" hint="They set their own password from the invitation.">
            <input id="inv-email" type="email" value={email}
              onChange={(e) => setEmail(e.target.value)} className={INPUT} />
          </Field>
        </div>
      </Modal>
    </>
  );
}
