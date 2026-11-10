import { Gavel, Wallet, UserCheck, TriangleAlert, CircleHelp } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { CreateButton, RowMenu } from "@/components/ui/crud";
import { FilterChips, SearchBox, ExportButton } from "@/components/ui/toolbar";
import { fineFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { nowLocal } from "@/lib/options";
import { money, num, dateTime } from "@/lib/format";
import { canWriteOps } from "@/lib/roles";

export const dynamic = "force-dynamic";

const TONE: Record<string, "good" | "warn" | "crit" | "neutral" | "brand"> = {
  open: "neutral", assigned: "warn", disputed: "crit", paid: "good", waived: "neutral",
};

export default async function FinesPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const { view = "all", q } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  const canWrite = canWriteOps(me?.role);

  const [{ data: fines }, { data: vehicles }, { data: drivers }] = await Promise.all([
    supabase
      .from("traffic_fines")
      .select("*, drivers(full_name, code), vehicles(code, plate), trips(trip_no)")
      .is("deleted_at", null)
      .order("occurred_at", { ascending: false }),
    supabase.from("vehicles").select("id, code, plate").is("deleted_at", null).order("code"),
    supabase.from("drivers").select("id, code, full_name").is("deleted_at", null).order("code"),
  ]);

  const all = fines ?? [];
  const counts = {
    all: all.length,
    unattributed: all.filter((f) => !f.driver_id).length,
    unpaid: all.filter((f) => f.status !== "paid" && f.status !== "waived").length,
    points: all.filter((f) => Number(f.black_points) > 0).length,
  };

  let rows = all;
  if (view === "unattributed") rows = all.filter((f) => !f.driver_id);
  else if (view === "unpaid") rows = all.filter((f) => f.status !== "paid" && f.status !== "waived");
  else if (view === "points") rows = all.filter((f) => Number(f.black_points) > 0);

  if (q) {
    const needle = q.toLowerCase();
    rows = rows.filter((f) =>
      [f.reference, f.plate, f.offence, f.location,
       (f.drivers as { full_name: string } | null)?.full_name]
        .some((v) => String(v ?? "").toLowerCase().includes(needle)),
    );
  }

  const outstanding = all
    .filter((f) => f.status !== "paid" && f.status !== "waived")
    .reduce((a, f) => a + Number(f.amount ?? 0), 0);
  const recoverable = all
    .filter((f) => f.deduct_from_driver && f.driver_id && f.status !== "paid")
    .reduce((a, f) => a + Number(f.amount ?? 0), 0);
  const points = all.reduce((a, f) => a + Number(f.black_points ?? 0), 0);

  const fields = fineFields(
    toOptions(vehicles, (v) => `${v.code} · ${v.plate}`),
    toOptions(drivers, (d) => `${d.code} · ${d.full_name}`),
  );
  const csv = rows.map((f) => ({
    reference: f.reference, plate: f.plate, occurred_at: f.occurred_at,
    offence: f.offence, location: f.location, amount: f.amount,
    black_points: f.black_points,
    driver: (f.drivers as { full_name: string } | null)?.full_name ?? "",
    trip: (f.trips as { trip_no: string } | null)?.trip_no ?? "",
    status: f.status, recover_from_driver: f.deduct_from_driver,
  }));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Governance · violations"
        title="Traffic fines"
        subtitle="A fine arrives against a plate and a moment. The system already knows which trip was running and who was driving, so attribution happens on entry rather than after an investigation."
        action={
          <>
            <ExportButton rows={csv} filename="traffic-fines" />
            {canWrite ? (
            <CreateButton table="traffic_fines" label="Add fine" fields={fields}
              description="Leave the vehicle and driver blank — they are matched from the plate and the time."
              defaults={{ occurred_at: nowLocal(), status: "open", deduct_from_driver: true, black_points: 0 }} />
            ) : null}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Fines recorded" value={all.length} format="int" icon={<Gavel className="size-4" />} />
        <StatTile label="Outstanding" value={outstanding} format="money" tone={outstanding ? "crit" : "good"} icon={<Wallet className="size-4" />} delay={0.05} />
        <StatTile label="Recoverable from drivers" value={recoverable} format="money" tone="warn" icon={<UserCheck className="size-4" />} delay={0.1} />
        <StatTile label="Black points on the fleet" value={points} format="int" tone={points ? "warn" : "good"} icon={<TriangleAlert className="size-4" />} delay={0.15} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <FilterChips
          options={[
            { key: "all", label: "All", count: counts.all },
            { key: "unpaid", label: "Unpaid", count: counts.unpaid },
            { key: "unattributed", label: "Unattributed", count: counts.unattributed },
            { key: "points", label: "With points", count: counts.points },
          ]}
        />
        <SearchBox placeholder="Search by reference, plate, driver…" />
      </div>

      <Reveal delay={0.2}>
        <Card className="mt-3 overflow-hidden">
          {rows.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Reference</Th><Th>Plate</Th><Th>When</Th><Th>Offence</Th>
                  <Th>Attributed to</Th><Th>Trip</Th><Th align="right">Points</Th>
                  <Th align="right">Amount</Th><Th>Status</Th>
                  {canWrite ? <Th align="right"></Th> : null}
                </tr>
              </thead>
              <tbody>
                {rows.map((f) => {
                  const driver = f.drivers as { full_name: string } | null;
                  return (
                    <Tr key={f.id}>
                      <Td className="font-mono text-[0.78rem]">{f.reference}</Td>
                      <Td className="font-mono text-[0.8rem]">{f.plate}</Td>
                      <Td className="whitespace-nowrap text-[0.82rem]">{dateTime(f.occurred_at)}</Td>
                      <Td className="max-w-[240px] text-[0.84rem]">
                        {f.offence}
                        <span className="block text-[0.72rem] text-[var(--text-faint)]">{f.location}</span>
                      </Td>
                      <Td className="text-[0.84rem]">
                        {driver ? (
                          <>
                            {driver.full_name}
                            {f.deduct_from_driver ? (
                              <span className="block text-[0.7rem] text-warn-600 dark:text-warn-300">
                                Recovered from pay
                              </span>
                            ) : null}
                          </>
                        ) : (
                          <span className="flex items-center gap-1 text-[var(--text-faint)]">
                            <CircleHelp className="size-3.5" /> No matching trip
                          </span>
                        )}
                      </Td>
                      <Td className="font-mono text-[0.76rem] text-[var(--text-soft)]">
                        {(f.trips as { trip_no: string } | null)?.trip_no ?? "—"}
                      </Td>
                      <Td align="right">
                        {Number(f.black_points) ? (
                          <Badge tone="warn">{num(f.black_points)}</Badge>
                        ) : "—"}
                      </Td>
                      <Td align="right" className="font-medium">{money(f.amount)}</Td>
                      <Td><Badge tone={TONE[f.status] ?? "neutral"}>{f.status}</Badge></Td>
                      {canWrite ? (
                      <Td align="right">
                        <RowMenu table="traffic_fines" id={f.id} subject={f.reference ?? f.plate}
                          voidLabel="Void fine" fields={fields}
                          initial={{
                            reference: f.reference ?? "", plate: f.plate,
                            occurred_at: String(f.occurred_at).slice(0, 16),
                            location: f.location ?? "", offence: f.offence ?? "",
                            amount: f.amount, black_points: f.black_points,
                            status: f.status, deduct_from_driver: f.deduct_from_driver,
                            vehicle_id: f.vehicle_id ?? "", driver_id: f.driver_id ?? "",
                          }} />
                      </Td>
                      ) : null}
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          ) : (
            <Empty
              title={q ? "Nothing matches that search" : "No fines recorded"}
              hint={q ? undefined : "Add one and it will attach itself to the trip that was running at that moment."}
            />
          )}
        </Card>
      </Reveal>
    </div>
  );
}
