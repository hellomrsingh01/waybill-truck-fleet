import { ShieldCheck, ShieldAlert, ShieldX, Ban, Gavel } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { fullDate, num, money, dateTime } from "@/lib/format";
import { isMechanic } from "@/lib/roles";

export const dynamic = "force-dynamic";

export default async function CompliancePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  const mechanic = isMechanic(me?.role);

  const [{ data: docs }, { data: fines }] = await Promise.all([
    supabase.from("document_expiries").select("*").order("expires_on"),
    mechanic
      ? Promise.resolve({ data: [] })
      : supabase.from("traffic_fines").select("*, drivers(full_name), vehicles(code)")
          .is("deleted_at", null).order("occurred_at", { ascending: false }),
  ]);

  const rows = (docs ?? []).filter((d) => !mechanic || d.owner_kind === "vehicle");
  const expired = rows.filter((d) => d.state === "expired");
  const expiring = rows.filter((d) => d.state === "expiring");
  const valid = rows.filter((d) => d.state === "valid");

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Governance"
        title="Compliance"
        subtitle={mechanic
          ? "Vehicle papers that keep a truck legal. An expired document blocks dispatch."
          : "One list across drivers, vehicles and the company. A truck or driver with an expired document cannot be assigned a trip — the rule stops the mistake instead of reporting it afterwards."}
      />

      <div className={`grid grid-cols-2 gap-3 ${mechanic ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
        <StatTile label="Expired" value={expired.length} format="int" tone={expired.length ? "crit" : "good"} icon={<ShieldX className="size-4" />} />
        <StatTile label="Expiring within 60 days" value={expiring.length} format="int" tone={expiring.length ? "warn" : "good"} icon={<ShieldAlert className="size-4" />} delay={0.05} />
        <StatTile label="In order" value={valid.length} format="int" tone="good" icon={<ShieldCheck className="size-4" />} delay={0.1} />
        {mechanic ? null : (
        <StatTile label="Open traffic fines" value={(fines ?? []).filter((f) => f.status !== "paid" && f.status !== "waived").length} format="int" tone="warn" icon={<Gavel className="size-4" />} delay={0.15} />
        )}
      </div>

      <Reveal delay={0.2}>
        <Card className="mt-4 overflow-hidden">
          <CardHeader
            title="Document register"
            subtitle="Alerts fire at 60, 30, 15 and 7 days to whoever can actually act"
          />
          {rows.length ? (
            <Table>
              <thead>
                <tr><Th>Document</Th><Th>Belongs to</Th><Th>Kind</Th><Th align="right">Expires</Th><Th align="right">Days</Th><Th>State</Th></tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <Tr key={d.id}>
                    <Td>
                      <span className="block text-[0.86rem] font-medium">{d.doc_type}</span>
                      <span className="block font-mono text-[0.72rem] text-[var(--text-faint)]">{d.number}</span>
                    </Td>
                    <Td className="text-[0.85rem]">{d.subject}</Td>
                    <Td><Badge tone="neutral">{d.owner_kind}</Badge></Td>
                    <Td align="right" className="text-[0.82rem]">{fullDate(d.expires_on)}</Td>
                    <Td align="right" className="tnum">
                      {Number(d.days_left) < 0 ? `${Math.abs(Number(d.days_left))} over` : num(d.days_left)}
                    </Td>
                    <Td>
                      {d.state === "expired" ? (
                        <Badge tone="crit"><Ban className="size-3" /> Expired — blocks dispatch</Badge>
                      ) : d.state === "expiring" ? (
                        <Badge tone="warn">Expiring</Badge>
                      ) : (
                        <Badge tone="good">Valid</Badge>
                      )}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : <Empty title="No documents on file" />}
        </Card>
      </Reveal>

      {mechanic ? null : (
      <Reveal delay={0.26}>
        <Card className="mt-4 overflow-hidden">
          <CardHeader
            title="Traffic fines"
            subtitle="Matched to the plate and the moment, and therefore to the trip and the driver — without anyone investigating"
          />
          {fines?.length ? (
            <Table>
              <thead>
                <tr><Th>Reference</Th><Th>Plate</Th><Th>When</Th><Th>Offence</Th><Th>Attributed to</Th><Th align="right">Points</Th><Th align="right">Amount</Th><Th>Status</Th></tr>
              </thead>
              <tbody>
                {fines.map((f) => (
                  <Tr key={f.id}>
                    <Td className="font-mono text-[0.78rem]">{f.reference}</Td>
                    <Td className="font-mono text-[0.8rem]">{f.plate}</Td>
                    <Td className="whitespace-nowrap text-[0.82rem]">{dateTime(f.occurred_at)}</Td>
                    <Td className="max-w-[260px] text-[0.84rem]">
                      {f.offence}
                      <span className="block text-[0.72rem] text-[var(--text-faint)]">{f.location}</span>
                    </Td>
                    <Td className="text-[0.84rem]">
                      {(f.drivers as { full_name: string } | null)?.full_name ?? (
                        <span className="text-[var(--text-faint)]">Unmatched</span>
                      )}
                    </Td>
                    <Td align="right">{f.black_points || "—"}</Td>
                    <Td align="right" className="font-medium">{money(f.amount)}</Td>
                    <Td>
                      <Badge tone={f.status === "paid" ? "good" : f.status === "assigned" ? "warn" : f.status === "disputed" ? "crit" : "neutral"}>
                        {f.status}
                      </Badge>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : <Empty title="No fines recorded" />}
        </Card>
      </Reveal>
      )}
    </div>
  );
}
