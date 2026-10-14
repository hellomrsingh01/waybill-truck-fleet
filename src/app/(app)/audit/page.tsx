import { History, Plus, PencilLine, Ban, RotateCcw, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile, Reveal } from "@/components/ui/stat";
import { dateTime, num } from "@/lib/format";

export const dynamic = "force-dynamic";

const ACTION: Record<string, { tone: "good" | "warn" | "crit" | "neutral" | "brand"; icon: typeof Plus; label: string }> = {
  insert: { tone: "good", icon: Plus, label: "Created" },
  update: { tone: "warn", icon: PencilLine, label: "Edited" },
  void: { tone: "crit", icon: Ban, label: "Voided" },
  restore: { tone: "brand", icon: RotateCcw, label: "Restored" },
};

const HIDE_KEYS = new Set(["updated_at", "created_at", "id", "tenant_id"]);

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string }>;
}) {
  const { table } = await searchParams;
  const supabase = await createClient();

  let q = supabase.from("audit_log").select("*").order("at", { ascending: false }).limit(150);
  if (table) q = q.eq("table_name", table);

  const [{ data: entries }, { data: all }] = await Promise.all([
    q,
    supabase.from("audit_log").select("table_name, action"),
  ]);

  const rows = entries ?? [];
  const counts = (all ?? []).reduce<Record<string, number>>((a, r) => {
    a[r.table_name] = (a[r.table_name] ?? 0) + 1;
    return a;
  }, {});
  const tables = Object.entries(counts).sort(([, a], [, b]) => b - a);
  const edits = (all ?? []).filter((r) => r.action === "update").length;
  const voids = (all ?? []).filter((r) => r.action === "void").length;

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Governance"
        title="Audit trail"
        subtitle="Every create, edit and void, with who did it and what changed. Append only — the application has no path that deletes from this table, and nothing in the product hard-deletes a record."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Entries recorded" value={(all ?? []).length} format="int" icon={<History className="size-4" />} />
        <StatTile label="Edits to existing records" value={edits} format="int" tone={edits ? "warn" : "neutral"} icon={<PencilLine className="size-4" />} delay={0.05} />
        <StatTile label="Records voided" value={voids} format="int" tone={voids ? "crit" : "good"} icon={<Ban className="size-4" />} delay={0.1} />
        <StatTile label="Records deleted" value={0} format="int" tone="good" hint="By design — nothing can be" icon={<ShieldCheck className="size-4" />} delay={0.15} />
      </div>

      <Reveal delay={0.2}>
        <Card className="mt-4 overflow-hidden">
          <CardHeader
            title="Activity"
            subtitle={table ? `Filtered to ${table}` : "Across every table"}
            action={
              <div className="flex flex-wrap gap-1">
                <a
                  href="/audit"
                  className={
                    !table
                      ? "rounded-md bg-brand-600 px-2.5 py-1 text-[0.76rem] font-medium text-white"
                      : "rounded-md border px-2.5 py-1 text-[0.76rem] text-[var(--text-soft)] hover:bg-[var(--surface-sunk)]"
                  }
                >
                  All
                </a>
                {tables.slice(0, 6).map(([t, n]) => (
                  <a
                    key={t}
                    href={`/audit?table=${t}`}
                    className={
                      table === t
                        ? "rounded-md bg-brand-600 px-2.5 py-1 text-[0.76rem] font-medium text-white"
                        : "rounded-md border px-2.5 py-1 text-[0.76rem] text-[var(--text-soft)] hover:bg-[var(--surface-sunk)]"
                    }
                  >
                    {t} <span className="opacity-60">{num(n)}</span>
                  </a>
                ))}
              </div>
            }
          />
          {rows.length ? (
            <Table>
              <thead>
                <tr><Th>When</Th><Th>Action</Th><Th>Table</Th><Th>Record</Th><Th>By</Th><Th>What changed</Th></tr>
              </thead>
              <tbody>
                {rows.map((e) => {
                  const a = ACTION[e.action] ?? ACTION.update;
                  const Icon = a.icon;
                  const changed = (e.changed ?? {}) as Record<string, unknown>;
                  const keys = Object.keys(changed).filter((k) => !HIDE_KEYS.has(k));
                  return (
                    <Tr key={e.id}>
                      <Td className="whitespace-nowrap text-[0.8rem]">{dateTime(e.at)}</Td>
                      <Td>
                        <Badge tone={a.tone}><Icon className="size-3" /> {a.label}</Badge>
                      </Td>
                      <Td className="font-mono text-[0.78rem]">{e.table_name}</Td>
                      <Td className="font-mono text-[0.74rem] text-[var(--text-faint)]">
                        {e.record_id.slice(0, 8)}
                      </Td>
                      <Td className="text-[0.82rem]">
                        {e.actor_name ?? <span className="text-[var(--text-faint)]">system</span>}
                      </Td>
                      <Td>
                        {keys.length ? (
                          <span className="flex flex-wrap gap-1">
                            {keys.slice(0, 4).map((k) => (
                              <span
                                key={k}
                                className="rounded border bg-[var(--surface-sunk)] px-1.5 py-px font-mono text-[0.7rem] text-[var(--text-soft)]"
                              >
                                {k}
                              </span>
                            ))}
                            {keys.length > 4 ? (
                              <span className="text-[0.72rem] text-[var(--text-faint)]">
                                +{keys.length - 4}
                              </span>
                            ) : null}
                          </span>
                        ) : (
                          <span className="text-[0.78rem] text-[var(--text-faint)]">—</span>
                        )}
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          ) : <Empty title="Nothing recorded yet" />}
        </Card>
      </Reveal>
    </div>
  );
}
