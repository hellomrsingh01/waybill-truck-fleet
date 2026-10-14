import { Building2, Receipt, Clock, Globe, Users, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, PageHeader } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/stat";
import { money, num, pct, fullDate } from "@/lib/format";
import { SettingsButton } from "./form";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const supabase = await createClient();
  const [{ data: tenant }, { data: profiles }, { data: categories }] = await Promise.all([
    supabase.from("tenants").select("*").single(),
    supabase.from("profiles").select("*").order("role"),
    supabase.from("expense_categories").select("*").order("sort_order"),
  ]);

  if (!tenant) return null;

  const facts = [
    { icon: Building2, label: "Legal name", value: tenant.legal_name ?? tenant.name },
    { icon: ShieldCheck, label: "Trade licence", value: tenant.trade_licence ?? "—" },
    { icon: Globe, label: "Country and timezone", value: `${tenant.country} · ${tenant.timezone}` },
    { icon: Receipt, label: `${tenant.tax_label} registration`, value: tenant.tax_number ?? "—" },
    { icon: Receipt, label: `${tenant.tax_label} rate`, value: pct(Number(tenant.tax_rate)) },
    { icon: Receipt, label: "Receipt required above", value: money(tenant.receipt_threshold) },
    { icon: Clock, label: "Default free waiting hours", value: `${num(tenant.detention_free_hours, 1)} h` },
    { icon: Users, label: "Vehicle limit on this plan", value: num(tenant.vehicle_limit) },
  ];

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader
        eyebrow="Governance"
        title="Company settings"
        subtitle="The values here are not cosmetic — the tax rate lands on every invoice, the receipt threshold decides what can be approved, and the free-hours figure sets when detention starts being charged."
        action={
          <SettingsButton
            initial={{
              name: tenant.name, legal_name: tenant.legal_name ?? "",
              trade_licence: tenant.trade_licence ?? "", tax_number: tenant.tax_number ?? "",
              country: tenant.country, timezone: tenant.timezone,
              tax_label: tenant.tax_label, tax_rate: tenant.tax_rate,
              base_currency: tenant.base_currency,
              receipt_threshold: tenant.receipt_threshold,
              detention_free_hours: tenant.detention_free_hours,
              vehicle_limit: tenant.vehicle_limit,
            }}
          />
        }
      />

      <Reveal>
        <Card className="overflow-hidden">
          <CardHeader
            title={tenant.name}
            subtitle={`${tenant.slug}.waybill.app · ${tenant.base_currency}`}
            action={<Badge tone="brand">{tenant.plan}</Badge>}
          />
          <dl className="grid gap-px bg-[var(--line)] sm:grid-cols-2 lg:grid-cols-4">
            {facts.map((f) => (
              <div key={f.label} className="bg-[var(--surface)] px-5 py-4">
                <dt className="eyebrow mb-1.5 flex items-center gap-1.5">
                  <f.icon className="size-3" /> {f.label}
                </dt>
                <dd className="text-[0.95rem] font-medium">{f.value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </Reveal>

      <Reveal delay={0.08}>
        <Card className="mt-4 overflow-hidden">
          <CardHeader
            title="People"
            subtitle="Roles decide what each person can reach, enforced by row level security rather than by hiding menu items"
          />
          <Table>
            <thead>
              <tr><Th>Name</Th><Th>Email</Th><Th>Role</Th><Th>Language</Th><Th>Since</Th><Th>State</Th></tr>
            </thead>
            <tbody>
              {(profiles ?? []).map((p) => (
                <Tr key={p.id}>
                  <Td className="text-[0.88rem] font-medium">{p.full_name}</Td>
                  <Td className="text-[0.82rem] text-[var(--text-soft)]">{p.email}</Td>
                  <Td><Badge tone={["owner", "partner"].includes(p.role) ? "brand" : "neutral"}>{p.role}</Badge></Td>
                  <Td className="text-[0.82rem] uppercase">{p.language}</Td>
                  <Td className="text-[0.82rem]">{fullDate(p.created_at)}</Td>
                  <Td>
                    <Badge tone={p.is_active ? "good" : "neutral"}>
                      {p.is_active ? "Active" : "Disabled"}
                    </Badge>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </Reveal>

      <Reveal delay={0.16}>
        <Card className="mt-4 overflow-hidden">
          <CardHeader title="Expense categories" subtitle="What costs can be filed against" />
          <div className="flex flex-wrap gap-2 px-5 py-4">
            {(categories ?? []).map((c) => (
              <Badge key={c.id} tone={c.is_overhead ? "warn" : "neutral"}>
                {c.label}
                {c.is_overhead ? " · overhead" : ""}
              </Badge>
            ))}
          </div>
        </Card>
      </Reveal>
    </div>
  );
}
