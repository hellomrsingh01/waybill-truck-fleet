import { Banknote, Calculator, CircleCheck, Clock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Table, Th, Td, Tr, Badge, Empty, PageHeader } from "@/components/ui/primitives";
import { StatTile } from "@/components/ui/stat";
import { CreateButton, RowMenu } from "@/components/ui/crud";
import { SearchBox, Tabs } from "@/components/ui/toolbar";
import { advanceFields, bonusFields, deductionFields, payrollRunFields, salaryConfigFields } from "@/lib/forms";
import { toOptions } from "@/lib/opts";
import { MONTHS } from "@/lib/options";
import { fullDate, isoDate, money, num } from "@/lib/format";

export const dynamic = "force-dynamic";

const MONTH = new Map(MONTHS.map((o) => [o.value, o.label]));

const TONE = { pending: "warn", paid: "good" } as const;

function periodOf(month: number, year: number) {
  return `${MONTH.get(String(month)) ?? month} ${year}`;
}

function effectiveRange(from: string, to: string | null) {
  return to ? `${fullDate(from)} – ${fullDate(to)}` : fullDate(from);
}

function Bonuses({
  rows,
  needle,
  fields,
  today,
}: {
  rows: {
    id: string;
    driver_id: string;
    bonus_type: string;
    amount: number;
    bonus_on: string;
    description: string | null;
    status: string;
    drivers: { full_name: string; code: string } | null;
  }[];
  needle: string;
  fields: ReturnType<typeof bonusFields>;
  today: string;
}) {
  const shown = rows.filter((b) => {
    if (!needle) return true;
    return [b.drivers?.full_name, b.drivers?.code, b.bonus_type, b.description, b.status]
      .some((v) => String(v ?? "").toLowerCase().includes(needle));
  });

  return (
    <Card className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <SearchBox placeholder="Search…" />
        <CreateButton
          table="payroll_bonuses"
          label="Add bonus"
          title="Add bonus"
          submitLabel="Save"
          wide={false}
          fields={fields}
          defaults={{
            bonus_type: "Performance",
            amount: 0,
            bonus_on: today,
          }}
        />
      </div>
      <Table>
        <thead>
          <tr>
            <Th>Employee</Th>
            <Th>Type</Th>
            <Th align="right">Amount</Th>
            <Th>Date</Th>
            <Th>Status</Th>
            <Th align="right">Actions</Th>
          </tr>
        </thead>
        <tbody>
          {shown.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-4 py-16 text-center text-[0.875rem] text-[var(--text-soft)]">
                No bonuses found
              </td>
            </tr>
          ) : shown.map((b) => (
            <Tr key={b.id}>
              <Td>
                <span className="block font-medium">{b.drivers?.full_name ?? "Employee"}</span>
                {b.drivers?.code ? <span className="block font-mono text-[0.72rem] text-[var(--text-faint)]">{b.drivers.code}</span> : null}
              </Td>
              <Td>{b.bonus_type}</Td>
              <Td align="right" className="tnum">{money(b.amount)}</Td>
              <Td>{fullDate(b.bonus_on)}</Td>
              <Td>
                <Badge tone="warn">Pending</Badge>
              </Td>
              <Td align="right">
                <RowMenu
                  table="payroll_bonuses"
                  id={b.id}
                  subject={b.drivers?.full_name ?? "Bonus"}
                  voidLabel="Void bonus"
                  wide={false}
                  fields={fields}
                  initial={{
                    driver_id: b.driver_id,
                    bonus_type: b.bonus_type,
                    amount: b.amount,
                    bonus_on: b.bonus_on,
                    description: b.description ?? "",
                  }}
                />
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function Advances({
  rows,
  needle,
  fields,
  today,
}: {
  rows: {
    id: string;
    advance_no: string;
    driver_id: string;
    requested_on: string;
    amount: number;
    remaining: number;
    reason: string | null;
    repayment_method: string;
    notes: string | null;
    status: string;
    drivers: { full_name: string; code: string } | null;
  }[];
  needle: string;
  fields: ReturnType<typeof advanceFields>;
  today: string;
}) {
  const shown = rows.filter((a) => {
    if (!needle) return true;
    return [a.advance_no, a.drivers?.full_name, a.drivers?.code, a.reason, a.repayment_method, a.status]
      .some((v) => String(v ?? "").toLowerCase().includes(needle));
  });

  return (
    <Card className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <SearchBox placeholder="Search…" />
        <CreateButton
          table="payroll_advances"
          label="Request advance"
          title="New advance request"
          submitLabel="Submit request"
          wide={false}
          fields={fields}
          defaults={{
            requested_on: today,
            amount: 0,
            repayment_method: "Full Salary Deduction",
          }}
        />
      </div>
      <Table>
        <thead>
          <tr>
            <Th>Advance #</Th>
            <Th>Employee</Th>
            <Th align="right">Amount</Th>
            <Th align="right">Remaining</Th>
            <Th>Repayment</Th>
            <Th>Status</Th>
            <Th align="right">Actions</Th>
          </tr>
        </thead>
        <tbody>
          {shown.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-4 py-16 text-center text-[0.875rem] text-[var(--text-soft)]">
                No advance requests found
              </td>
            </tr>
          ) : shown.map((a) => (
            <Tr key={a.id}>
              <Td className="font-mono text-[0.8rem]">{a.advance_no}</Td>
              <Td>
                <span className="block font-medium">{a.drivers?.full_name ?? "Employee"}</span>
                {a.drivers?.code ? <span className="block font-mono text-[0.72rem] text-[var(--text-faint)]">{a.drivers.code}</span> : null}
              </Td>
              <Td align="right" className="tnum">{money(a.amount)}</Td>
              <Td align="right" className="tnum">{money(a.remaining)}</Td>
              <Td>{a.repayment_method}</Td>
              <Td>
                <Badge tone="warn">Pending</Badge>
              </Td>
              <Td align="right">
                <RowMenu
                  table="payroll_advances"
                  id={a.id}
                  subject={a.advance_no}
                  voidLabel="Void advance"
                  wide={false}
                  fields={fields}
                  initial={{
                    driver_id: a.driver_id,
                    requested_on: a.requested_on,
                    amount: a.amount,
                    reason: a.reason ?? "",
                    repayment_method: a.repayment_method,
                    notes: a.notes ?? "",
                  }}
                />
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function Deductions({
  rows,
  needle,
  fields,
  today,
}: {
  rows: {
    id: string;
    driver_id: string;
    deduction_type: string;
    description: string | null;
    amount: number;
    is_percentage: boolean;
    frequency: string;
    effective_from: string;
    effective_to: string | null;
    is_active: boolean;
    drivers: { full_name: string; code: string } | null;
  }[];
  needle: string;
  fields: ReturnType<typeof deductionFields>;
  today: string;
}) {
  const shown = rows.filter((d) => {
    if (!needle) return true;
    return [d.drivers?.full_name, d.drivers?.code, d.deduction_type, d.description, d.frequency]
      .some((v) => String(v ?? "").toLowerCase().includes(needle));
  });

  return (
    <Card className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <SearchBox placeholder="Search…" />
        <CreateButton
          table="payroll_deductions"
          label="Add deduction"
          title="Add deduction"
          submitLabel="Save"
          wide={false}
          fields={fields}
          defaults={{
            deduction_type: "Housing",
            amount: 0,
            is_percentage: false,
            frequency: "One Time",
            effective_from: today,
            is_active: true,
          }}
        />
      </div>
      <Table>
        <thead>
          <tr>
            <Th>Employee</Th>
            <Th>Type</Th>
            <Th align="right">Amount</Th>
            <Th>Frequency</Th>
            <Th>Effective</Th>
            <Th>Active</Th>
            <Th align="right">Actions</Th>
          </tr>
        </thead>
        <tbody>
          {shown.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-4 py-16 text-center text-[0.875rem] text-[var(--text-soft)]">
                No deductions found
              </td>
            </tr>
          ) : shown.map((d) => (
            <Tr key={d.id}>
              <Td>
                <span className="block font-medium">{d.drivers?.full_name ?? "Employee"}</span>
                {d.drivers?.code ? <span className="block font-mono text-[0.72rem] text-[var(--text-faint)]">{d.drivers.code}</span> : null}
              </Td>
              <Td>{d.deduction_type}</Td>
              <Td align="right" className="tnum">{d.is_percentage ? `${num(d.amount)}%` : money(d.amount)}</Td>
              <Td>{d.frequency}</Td>
              <Td>{effectiveRange(d.effective_from, d.effective_to)}</Td>
              <Td>
                <Badge tone={d.is_active ? "good" : "neutral"}>{d.is_active ? "Active" : "Inactive"}</Badge>
              </Td>
              <Td align="right">
                <RowMenu
                  table="payroll_deductions"
                  id={d.id}
                  subject={d.drivers?.full_name ?? "Deduction"}
                  voidLabel="Void deduction"
                  wide={false}
                  fields={fields}
                  initial={{
                    driver_id: d.driver_id,
                    deduction_type: d.deduction_type,
                    description: d.description ?? "",
                    amount: d.amount,
                    is_percentage: d.is_percentage,
                    frequency: d.frequency,
                    effective_from: d.effective_from,
                    effective_to: d.effective_to ?? "",
                    is_active: d.is_active,
                  }}
                />
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function SalarySetup({
  rows,
  needle,
  fields,
  today,
}: {
  rows: {
    id: string;
    driver_id: string;
    base_salary: number;
    monthly_hours: number;
    hourly_rate: number;
    overtime_multiplier: number;
    standby_multiplier: number;
    holiday_multiplier: number;
    payment_mode: string;
    effective_from: string;
    notes: string | null;
    drivers: { full_name: string; code: string } | null;
  }[];
  needle: string;
  fields: ReturnType<typeof salaryConfigFields>;
  today: string;
}) {
  const shown = rows.filter((s) => {
    if (!needle) return true;
    return [s.drivers?.full_name, s.drivers?.code, s.payment_mode]
      .some((v) => String(v ?? "").toLowerCase().includes(needle));
  });

  return (
    <Card className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <SearchBox placeholder="Search employees…" />
        <CreateButton
          table="salary_configs"
          label="Add salary config"
          title="New salary configuration"
          submitLabel="Save"
          fields={fields}
          defaults={{
            base_salary: 0,
            monthly_hours: 208,
            hourly_rate: 0,
            overtime_multiplier: 1.25,
            standby_multiplier: 0.5,
            holiday_multiplier: 1.5,
            payment_mode: "WPS",
            effective_from: today,
          }}
        />
      </div>
      <Table>
        <thead>
          <tr>
            <Th>Employee</Th>
            <Th align="right">Base salary</Th>
            <Th align="right">Hourly rate</Th>
            <Th align="right" title="Overtime multiplier">OT ×</Th>
            <Th align="right" title="Standby multiplier">Standby ×</Th>
            <Th align="right" title="Holiday multiplier">Holiday ×</Th>
            <Th>Payment</Th>
            <Th align="right">Actions</Th>
          </tr>
        </thead>
        <tbody>
          {shown.length === 0 ? (
            <tr>
              <td colSpan={8} className="px-4 py-16 text-center text-[0.875rem] text-[var(--text-soft)]">
                No salary configurations found
              </td>
            </tr>
          ) : shown.map((s) => (
            <Tr key={s.id}>
              <Td>
                <span className="block font-medium">{s.drivers?.full_name ?? "Employee"}</span>
                {s.drivers?.code ? <span className="block font-mono text-[0.72rem] text-[var(--text-faint)]">{s.drivers.code}</span> : null}
              </Td>
              <Td align="right" className="tnum">{money(s.base_salary)}</Td>
              <Td align="right" className="tnum">{money(s.hourly_rate)}</Td>
              <Td align="right" className="tnum">{num(s.overtime_multiplier)}</Td>
              <Td align="right" className="tnum">{num(s.standby_multiplier)}</Td>
              <Td align="right" className="tnum">{num(s.holiday_multiplier)}</Td>
              <Td>{s.payment_mode}</Td>
              <Td align="right">
                <RowMenu
                  table="salary_configs"
                  id={s.id}
                  subject={s.drivers?.full_name ?? "Salary configuration"}
                  voidLabel="Void configuration"
                  fields={fields}
                  initial={{
                    driver_id: s.driver_id,
                    base_salary: s.base_salary,
                    monthly_hours: s.monthly_hours,
                    hourly_rate: s.hourly_rate,
                    overtime_multiplier: s.overtime_multiplier,
                    standby_multiplier: s.standby_multiplier,
                    holiday_multiplier: s.holiday_multiplier,
                    payment_mode: s.payment_mode,
                    effective_from: s.effective_from,
                    notes: s.notes ?? "",
                  }}
                />
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

export default async function PayrollPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string }>;
}) {
  const { tab = "runs", q = "" } = await searchParams;
  const section = tab === "salary" || tab === "deductions" || tab === "advances" || tab === "bonuses" ? tab : "runs";
  const supabase = await createClient();
  const [{ data: runs }, { data: configs }, { data: taken }, { data: asked }, { data: awarded }, { data: drivers }] = await Promise.all([
    supabase.from("payroll_runs").select("id, month, year, branch, notes, status, employees_count, gross, net")
      .is("deleted_at", null).order("year", { ascending: false }).order("month", { ascending: false }),
    supabase.from("salary_configs").select("*, drivers(full_name, code)").is("deleted_at", null).order("effective_from", { ascending: false }),
    supabase.from("payroll_deductions").select("*, drivers(full_name, code)").is("deleted_at", null).order("effective_from", { ascending: false }),
    supabase.from("payroll_advances").select("*, drivers(full_name, code)").is("deleted_at", null).order("requested_on", { ascending: false }),
    supabase.from("payroll_bonuses").select("*, drivers(full_name, code)").is("deleted_at", null).order("bonus_on", { ascending: false }),
    supabase.from("drivers").select("id, code, full_name").is("deleted_at", null).order("full_name"),
  ]);

  const rows = runs ?? [];
  const salaries = configs ?? [];
  const deductions = taken ?? [];
  const advances = asked ?? [];
  const bonuses = awarded ?? [];
  const today = isoDate();
  const employees = toOptions(drivers, (d) => `${d.code} · ${d.full_name}`);
  const fields = payrollRunFields();
  const salaryFields = salaryConfigFields(employees);
  const deductionForm = deductionFields(employees);
  const advanceForm = advanceFields(employees);
  const bonusForm = bonusFields(employees);
  const needle = q.trim().toLowerCase();
  const shown = rows.filter((r) => {
    if (!needle) return true;
    return [periodOf(r.month, r.year), r.branch, r.notes, r.status]
      .some((v) => String(v ?? "").toLowerCase().includes(needle));
  });
  const paid = rows.filter((r) => r.status === "paid").length;
  const pending = rows.filter((r) => r.status === "pending").length;
  const total = rows.reduce((sum, r) => sum + Number(r.net), 0);

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="HR · Workforce"
        title="Payroll"
        subtitle="Monthly salary calculations, deductions, advances, and bonuses"
      />

      <Tabs
        options={[
          { key: "runs", label: "Payroll runs" },
          { key: "salary", label: "Salary setup" },
          { key: "deductions", label: "Deductions" },
          { key: "advances", label: "Advances" },
          { key: "bonuses", label: "Bonuses" },
        ]}
      />

      {section === "runs" ? (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Total periods" value={rows.length} format="int" icon={<Clock className="size-4" />} />
            <StatTile label="Paid" value={paid} format="int" tone="good" icon={<CircleCheck className="size-4" />} delay={0.04} />
            <StatTile label="Pending" value={pending} format="int" tone="warn" icon={<Calculator className="size-4" />} delay={0.08} />
            <StatTile label="Total payroll" value={total} format="money" icon={<Banknote className="size-4" />} delay={0.12} />
          </div>

          <Card className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
              <SearchBox placeholder="Search periods…" />
              <CreateButton
                table="payroll_runs"
                label="New payroll run"
                title="New payroll run"
                submitLabel="Create payroll run"
                wide={false}
                fields={fields}
                defaults={{
                  month: String(Number(today.slice(5, 7))),
                  year: Number(today.slice(0, 4)),
                  branch: "All Branches",
                }}
              />
            </div>
            {shown.length === 0 ? (
              <Empty title="No payroll periods found" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Period</Th>
                    <Th>Branch</Th>
                    <Th align="right">Employees</Th>
                    <Th align="right">Gross</Th>
                    <Th align="right">Net</Th>
                    <Th>Status</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <Tr key={r.id}>
                      <Td className="font-medium">{periodOf(r.month, r.year)}</Td>
                      <Td>{r.branch}</Td>
                      <Td align="right" className="tnum">{r.employees_count}</Td>
                      <Td align="right" className="tnum">{money(r.gross)}</Td>
                      <Td align="right" className="tnum">{money(r.net)}</Td>
                      <Td>
                        <Badge tone={TONE[r.status as keyof typeof TONE] ?? "neutral"}>
                          {r.status === "paid" ? "Paid" : "Pending"}
                        </Badge>
                      </Td>
                      <Td align="right">
                        <RowMenu
                          table="payroll_runs"
                          id={r.id}
                          subject={periodOf(r.month, r.year)}
                          voidLabel="Void run"
                          wide={false}
                          fields={fields}
                          initial={{
                            month: String(r.month),
                            year: r.year,
                            branch: r.branch,
                            notes: r.notes ?? "",
                          }}
                        />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </>
      ) : section === "salary" ? (
        <SalarySetup rows={salaries} needle={needle} fields={salaryFields} today={today} />
      ) : section === "deductions" ? (
        <Deductions rows={deductions} needle={needle} fields={deductionForm} today={today} />
      ) : section === "advances" ? (
        <Advances rows={advances} needle={needle} fields={advanceForm} today={today} />
      ) : section === "bonuses" ? (
        <Bonuses rows={bonuses} needle={needle} fields={bonusForm} today={today} />
      ) : (
        <Card className="mt-4">
          <Empty title="Nothing here yet" />
        </Card>
      )}
    </div>
  );
}
