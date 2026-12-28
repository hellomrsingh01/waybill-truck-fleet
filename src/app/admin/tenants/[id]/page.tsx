import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getPlatformAdmin, withPlatformAdmin } from "@/lib/supabase/admin";
import { Card, CardHeader, Table, Th, Td, Tr, Badge } from "@/components/ui/primitives";
import { money, num, fullDate } from "@/lib/format";
import { PLAN_ENTITLEMENTS, entitlementsFor, type PlanFeature } from "@/lib/plans";
import { StatusButton, InviteButton, RestoreButton } from "../../provision";
import { PlanForm, RoleEditor, CancelButton, PasswordResetButton } from "./manage";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { SignOutButton } from "../../sign-out";

export const dynamic = "force-dynamic";

const STATUS_TONE: Record<string, "good" | "warn" | "crit" | "neutral"> = {
  active: "good", suspended: "warn", cancelled: "crit",
};

const FEATURE_LABELS: Record<PlanFeature, string> = {
  assistant: "AI Assistant",
  partners: "Partner ledger",
  financialReports: "Financial reports",
  payroll: "Payroll",
  projects: "Projects",
  accounting: "Chart of accounts & journal",
  purchaseOrders: "Purchase orders",
};

export default async function TenantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await getPlatformAdmin();
  if (!admin) redirect("/admin/login");

  const { id } = await params;
  const { db } = await withPlatformAdmin();

  const [{ data: tenant }, { data: users }] = await Promise.all([
    db.from("platform_tenants").select("*").eq("id", id).maybeSingle(),
    db
      .from("profiles")
      .select("id, full_name, email, role, is_active, created_at")
      .eq("tenant_id", id)
      .order("role")
      .order("full_name"),
  ]);

  if (!tenant) notFound();

  const ent = entitlementsFor(tenant.plan);
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "waybill.app";

  return (
    <div className="min-h-screen bg-[var(--page)]">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b bg-[var(--surface)]/85 px-5 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <span className="grid size-7 place-items-center rounded bg-crit-500">
            <svg viewBox="0 0 24 24" className="size-4" fill="none" aria-hidden>
              <path d="M12 3l7 3v5.5c0 4.2-2.9 8.1-7 9.5-4.1-1.4-7-5.3-7-9.5V6l7-3z"
                stroke="white" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="font-display text-[1rem] font-semibold tracking-tight">
            Waybill Platform
          </span>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <span className="text-right">
            <span className="block text-[0.82rem] font-medium leading-tight">{admin.full_name}</span>
            <span className="block text-[0.7rem] leading-tight text-[var(--text-faint)]">{admin.email}</span>
          </span>
          <SignOutButton />
        </div>
      </header>

      <main className="mx-auto max-w-[1100px] px-5 py-6 lg:px-8">
        <Link
          href="/admin"
          className="mb-4 inline-flex items-center gap-1.5 text-[0.82rem] text-[var(--text-soft)] hover:text-[var(--text)]"
        >
          <ArrowLeft className="size-3.5" /> All companies
        </Link>

        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow mb-1.5">Company</p>
            <h1 className="font-display text-[2rem] font-bold leading-none tracking-[-0.015em]">
              {tenant.name}
            </h1>
            <p className="mt-2 text-[0.95rem] text-[var(--text-soft)]">
              <span className="font-mono text-[0.85rem]">{tenant.slug}</span>.{rootDomain}
              {" · "}
              {tenant.country} · {tenant.base_currency}
              {" · "}
              since {fullDate(tenant.created_at)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={STATUS_TONE[tenant.status ?? ""] ?? "neutral"}>{tenant.status}</Badge>
            <Badge tone="brand">{tenant.plan}</Badge>
            {Number(tenant.users) === 0 ? <InviteButton tenantId={tenant.id!} /> : null}
            {tenant.status !== "cancelled" ? (
              <StatusButton tenantId={tenant.id!} name={tenant.name!} status={tenant.status ?? "active"} />
            ) : null}
            {tenant.status !== "cancelled" ? (
              <CancelButton tenantId={tenant.id!} name={tenant.name!} />
            ) : (
              <RestoreButton
                tenantId={tenant.id!}
                name={tenant.name!}
                slug={tenant.slug ?? ""}
                rootDomain={rootDomain}
              />
            )}
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Plan & limits"
              subtitle="Features unlock from the plan; vehicle cap can be overridden per company"
            />
            <div className="px-5 pb-5">
              <PlanForm
                tenantId={tenant.id!}
                plan={tenant.plan ?? "trial"}
                vehicleLimit={Number(tenant.vehicle_limit ?? ent.vehicleLimit)}
              />
              <dl className="mt-5 grid gap-2 border-t pt-4 text-[0.82rem]">
                {(Object.keys(FEATURE_LABELS) as PlanFeature[]).map((key) => (
                  <div key={key} className="flex justify-between gap-3">
                    <dt className="text-[var(--text-soft)]">{FEATURE_LABELS[key]}</dt>
                    <dd className={ent.features[key] ? "text-good-600" : "text-[var(--text-faint)]"}>
                      {ent.features[key] ? "Included" : "Not on this plan"}
                    </dd>
                  </div>
                ))}
                <div className="flex justify-between gap-3 border-t pt-2">
                  <dt className="text-[var(--text-soft)]">Default vehicle limit</dt>
                  <dd>{PLAN_ENTITLEMENTS[tenant.plan as keyof typeof PLAN_ENTITLEMENTS]?.vehicleLimit
                    ?? ent.vehicleLimit}</dd>
                </div>
              </dl>
            </div>
          </Card>

          <Card>
            <CardHeader title="Usage" subtitle="Live counts for this company" />
            <dl className="grid grid-cols-2 gap-px bg-[var(--line)]">
              {[
                { label: "Users", value: num(tenant.users) },
                { label: "Vehicles", value: `${num(tenant.vehicles)} / ${num(tenant.vehicle_limit)}` },
                { label: "Trips", value: num(tenant.trips) },
                { label: "Invoiced", value: money(tenant.invoiced) },
              ].map((row) => (
                <div key={row.label} className="bg-[var(--surface)] px-5 py-4">
                  <dt className="eyebrow mb-1">{row.label}</dt>
                  <dd className="text-[1.1rem] font-semibold">{row.value}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>

        <Card className="mt-4 overflow-hidden">
          <CardHeader
            title="People"
            subtitle="Role changes and password resets are written into this company's audit trail under your name. A password you set here is temporary — they must choose their own at next sign-in."
          />
          {(users ?? []).length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Name</Th>
                  <Th>Email</Th>
                  <Th>Role</Th>
                  <Th>Status</Th>
                  <Th align="right">Joined</Th>
                  <Th align="right">Access</Th>
                </tr>
              </thead>
              <tbody>
                {(users ?? []).map((u) => (
                  <Tr key={u.id}>
                    <Td className="font-medium">{u.full_name}</Td>
                    <Td className="text-[0.82rem] text-[var(--text-soft)]">{u.email ?? "—"}</Td>
                    <Td>
                      <RoleEditor
                        tenantId={tenant.id!}
                        profileId={u.id}
                        role={u.role}
                        disabled={!u.is_active}
                      />
                    </Td>
                    <Td>
                      <Badge tone={u.is_active ? "good" : "neutral"}>
                        {u.is_active ? "active" : "inactive"}
                      </Badge>
                    </Td>
                    <Td align="right" className="text-[0.8rem] text-[var(--text-soft)]">
                      {fullDate(u.created_at)}
                    </Td>
                    <Td align="right">
                      <PasswordResetButton
                        tenantId={tenant.id!}
                        profileId={u.id}
                        name={u.full_name}
                        email={u.email}
                      />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <p className="px-5 py-6 text-[0.88rem] text-[var(--text-soft)]">
              No users yet — invite an owner from the header.
            </p>
          )}
        </Card>
      </main>
    </div>
  );
}
