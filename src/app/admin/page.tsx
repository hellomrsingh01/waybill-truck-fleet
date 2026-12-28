import { redirect } from "next/navigation";
import {
  Building2, Users, Truck, Route as RouteIcon, ShieldAlert, ExternalLink,
} from "lucide-react";
import { getPlatformAdmin, withPlatformAdmin } from "@/lib/supabase/admin";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, Empty } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { money, num, relative, fullDate } from "@/lib/format";
import Link from "next/link";
import { ProvisionButton, StatusButton, InviteButton, RestoreButton } from "./provision";
import { SignOutButton } from "./sign-out";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { Button } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

const STATUS_TONE: Record<string, "good" | "warn" | "crit" | "neutral"> = {
  active: "good", suspended: "warn", cancelled: "crit",
};

export default async function PlatformConsole() {
  // A tenant user who signs in here gets sent to their own app, not an error.
  const admin = await getPlatformAdmin();
  if (!admin) redirect("/admin/login");

  const { db } = await withPlatformAdmin();
  const [{ data: tenants }, { data: countries }] = await Promise.all([
    db.from("platform_tenants").select("*").order("created_at", { ascending: false }),
    db.from("country_templates").select("*").order("label"),
  ]);

  const rows = tenants ?? [];
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "waybill.app";
  const active = rows.filter((t) => t.status === "active");
  const totalVehicles = rows.reduce((a, t) => a + Number(t.vehicles ?? 0), 0);
  const totalTrips = rows.reduce((a, t) => a + Number(t.trips ?? 0), 0);
  const totalInvoiced = rows.reduce((a, t) => a + Number(t.invoiced ?? 0), 0);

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
          <span className="rounded border px-1.5 py-px text-[0.66rem] font-medium uppercase tracking-wider text-[var(--text-faint)]">
            Operator
          </span>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <span className="text-right">
            <span className="block text-[0.82rem] font-medium leading-tight">
              {admin.full_name}
            </span>
            <span className="block text-[0.7rem] leading-tight text-[var(--text-faint)]">{admin.email}</span>
          </span>
          <SignOutButton />
        </div>
      </header>

      <main className="mx-auto max-w-[1300px] px-5 py-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow mb-1.5">Platform</p>
            <h1 className="font-display text-[2rem] font-bold leading-none tracking-[-0.015em]">
              Companies
            </h1>
            <p className="mt-2 max-w-2xl text-[0.95rem] text-[var(--text-soft)]">
              Every haulage company on the platform. Creating one seeds its chart of
              accounts, expense categories and country defaults, and invites its first
              owner — everything you do here is written into that company&apos;s own
              audit trail under your name.
            </p>
          </div>
          <ProvisionButton countries={countries ?? []} rootDomain={rootDomain} />
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Companies" value={rows.length} format="int"
            hint={`${num(active.length)} active`} icon={<Building2 className="size-4" />} />
          <StatTile label="Vehicles under management" value={totalVehicles} format="int"
            icon={<Truck className="size-4" />} delay={0.05} />
          <StatTile label="Trips recorded" value={totalTrips} format="int"
            icon={<RouteIcon className="size-4" />} delay={0.1} />
          <StatTile label="Invoiced across the platform" value={totalInvoiced} format="money"
            icon={<Users className="size-4" />} delay={0.15} />
        </div>

        <Reveal delay={0.2}>
          <Card className="mt-4 overflow-hidden">
            <CardHeader
              title="Tenants"
              subtitle="Each is completely isolated from the others at the database — verified on every commit by the isolation suite"
            />
            {rows.length ? (
              <Table>
                <thead>
                  <tr>
                    <Th>Company</Th><Th>Subdomain</Th><Th>Country</Th><Th>Plan</Th>
                    <Th align="right">Users</Th><Th align="right">Vehicles</Th>
                    <Th align="right">Trips</Th><Th align="right">Invoiced</Th>
                    <Th>Last activity</Th><Th>Status</Th><Th align="right"></Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => (
                    <Tr key={t.id}>
                      <Td>
                        <span className="block text-[0.9rem] font-medium">{t.name}</span>
                        <span className="block text-[0.72rem] text-[var(--text-faint)]">
                          {t.legal_name ?? `since ${fullDate(t.created_at)}`}
                        </span>
                      </Td>
                      <Td>
                        <span className="font-mono text-[0.78rem]">{t.slug}</span>
                        <span className="block text-[0.68rem] text-[var(--text-faint)]">
                          .{rootDomain}
                        </span>
                      </Td>
                      <Td className="text-[0.82rem]">
                        {t.country} · {t.base_currency}
                      </Td>
                      <Td><Badge tone="brand">{t.plan}</Badge></Td>
                      <Td align="right">{num(t.users)}</Td>
                      <Td align="right">
                        {num(t.vehicles)}
                        <span className="text-[var(--text-faint)]"> / {num(t.vehicle_limit)}</span>
                      </Td>
                      <Td align="right">{num(t.trips)}</Td>
                      <Td align="right">{money(t.invoiced)}</Td>
                      <Td className="whitespace-nowrap text-[0.8rem] text-[var(--text-soft)]">
                        {t.last_activity ? relative(t.last_activity) : "—"}
                      </Td>
                      <Td>
                        <Badge tone={STATUS_TONE[t.status ?? ""] ?? "neutral"}>{t.status}</Badge>
                      </Td>
                      <Td align="right">
                        <span className="flex justify-end gap-1.5">
                          <Link href={`/admin/tenants/${t.id}`}>
                            <Button size="sm" variant="secondary">Manage</Button>
                          </Link>
                          {Number(t.users) === 0 ? <InviteButton tenantId={t.id!} /> : null}
                          {t.status !== "cancelled" ? (
                            <StatusButton tenantId={t.id!} name={t.name!} status={t.status ?? "active"} />
                          ) : (
                            <RestoreButton
                              tenantId={t.id!}
                              name={t.name!}
                              slug={t.slug ?? ""}
                              rootDomain={rootDomain}
                            />
                          )}
                        </span>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <Empty title="No companies yet" hint="Add the first one to get started." />
            )}
          </Card>
        </Reveal>

        <Reveal delay={0.26}>
          <Card className="mt-4">
            <CardHeader title="What this console cannot do" subtitle="By design" />
            <ul className="flex flex-col gap-2.5 px-5 py-4 text-[0.88rem] text-[var(--text-soft)]">
              {[
                "Act inside a company invisibly — every action here appears in that company's own audit trail, under your name.",
                "Hard-delete a company. Cancel keeps every record and frees the subdomain, and can itself be undone — Restore brings them back and reclaims that subdomain if nobody has taken it. Suspend pauses sign-in without releasing it.",
                "Weaken tenant isolation. This console reaches the database through a separate path; row level security on the customer app is untouched by it.",
                "Keep a customer's password. One can be set here — handing an owner their first on a call, or resetting somebody locked out — but they are held at the change-password screen until they pick their own, after which the one you set no longer works and nobody here knows the new one.",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <ShieldAlert className="mt-0.5 size-4 shrink-0 text-[var(--text-faint)]" />
                  {line}
                </li>
              ))}
            </ul>
            <p className="border-t px-5 py-3 text-[0.82rem] text-[var(--text-soft)]">
              Locally there is no wildcard DNS, so every tenant is served from{" "}
              <a href="http://localhost:3200" className="inline-flex items-center gap-1 text-brand-600 hover:underline dark:text-brand-300">
                localhost:3200 <ExternalLink className="size-3" />
              </a>{" "}
              and resolved from the signed-in user rather than the hostname.
            </p>
          </Card>
        </Reveal>
      </main>
    </div>
  );
}
