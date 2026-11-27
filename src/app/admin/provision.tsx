"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Loader2, Ban, Play, Send } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/primitives";
import { provisionTenant, setTenantStatus, resendOwnerInvite } from "./actions";
import { PLANS, PLAN_ENTITLEMENTS, defaultVehicleLimit } from "@/lib/plans";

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
  const [f, setF] = React.useState({
    name: "", legal_name: "", slug: "", country: "AE",
    admin_name: "", admin_email: "", plan: "trial",
    vehicle_limit: String(defaultVehicleLimit("trial")),
  });

  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setF({ name: "", legal_name: "", slug: "", country: "AE",
             admin_name: "", admin_email: "", plan: "trial",
             vehicle_limit: String(defaultVehicleLimit("trial")) });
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
              <Field label="Email" hint="They set their own password from the invitation — you never handle it.">
                <input id="p-admin-email" type="email" required value={f.admin_email}
                  onChange={(e) => setF((s) => ({ ...s, admin_email: e.target.value }))}
                  placeholder="owner@gulfline.ae" className={INPUT} />
              </Field>
            </div>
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
