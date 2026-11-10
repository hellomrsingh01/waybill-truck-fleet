import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isoDate, monthStart, daysAgo } from "@/lib/format";

/* --------------------------------------------------------------------------
   Read-only lookups over the signed-in user's own tenant.

   Every function here goes through the ordinary Supabase client, so row level
   security applies exactly as it does everywhere else: a driver asking a
   question gets a driver's answer. These are shared by the built-in questions
   and by Claude's tools, so both paths return the same numbers.
   -------------------------------------------------------------------------- */

export type Figure = { label: string; value: string; hint?: string };
export type Row = Record<string, string | number | null>;

export type Answer = {
  headline: string;
  detail?: string;
  figures?: Figure[];
  table?: { columns: string[]; rows: Row[] };
  href?: { label: string; url: string };
};

const aed = (n: number) =>
  new Intl.NumberFormat("en-AE", { style: "currency", currency: "AED", maximumFractionDigits: 0 })
    .format(Number(n || 0));
const round = (n: number, d = 1) => Number(Number(n || 0).toFixed(d));

async function hidesMoney() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return true;
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  return data?.role === "driver" || data?.role === "mechanic";
}

const noRates: Answer = {
  headline: "Rates are not part of your view.",
  detail: "Agreed rates, margins and detention charges stay with the office.",
};

/* ------------------------------ operations ------------------------------- */

export async function liveTrips(): Promise<Answer> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("trip_margin")
    .select("trip_no, state, origin, destination, driver_name, vehicle_code, revenue")
    .in("state", ["assigned", "accepted", "at_loading", "loaded", "in_transit", "at_unloading"])
    .order("planned_for", { ascending: false });

  const rows = data ?? [];
  return {
    headline: rows.length
      ? `${rows.length} trip${rows.length === 1 ? "" : "s"} are on the road right now.`
      : "Nothing is on the road at the moment.",
    detail: rows.length
      ? "Each of these has been moved by the driver himself, so the office has not had to phone anyone."
      : undefined,
    table: rows.length
      ? {
          columns: ["Trip", "Route", "Driver", "Truck", "State"],
          rows: rows.map((t) => ({
            Trip: t.trip_no,
            Route: `${t.origin} → ${t.destination}`,
            Driver: t.driver_name,
            Truck: t.vehicle_code,
            State: String(t.state).replace(/_/g, " "),
          })),
        }
      : undefined,
    href: { label: "Open trips", url: "/trips?state=live" },
  };
}

export async function worstVehicles(): Promise<Answer> {
  if (await hidesMoney()) return noRates;
  const supabase = await createClient();
  const { data } = await supabase
    .from("vehicle_pnl")
    .select("code, plate, trip_count, revenue, margin, cost_per_km, total_km")
    .gt("trip_count", 0)
    .order("margin", { ascending: true });

  const rows = data ?? [];
  const worst = rows[0];
  const best = rows[rows.length - 1];

  return {
    headline: worst
      ? `${worst.code} is your weakest truck, contributing ${aed(Number(worst.margin))} across ${worst.trip_count} trips.`
      : "No vehicle has run a trip yet.",
    detail: best && worst && best.code !== worst.code
      ? `${best.code} contributes ${aed(Number(best.margin))} over a comparable number of runs. The gap between them is the argument for what to do next.`
      : undefined,
    table: rows.length
      ? {
          columns: ["Truck", "Trips", "Distance", "Revenue", "Margin", "Cost / km"],
          rows: rows.map((v) => ({
            Truck: `${v.code} · ${v.plate}`,
            Trips: Number(v.trip_count),
            Distance: `${Math.round(Number(v.total_km))} km`,
            Revenue: aed(Number(v.revenue)),
            Margin: aed(Number(v.margin)),
            "Cost / km": v.cost_per_km ? aed(Number(v.cost_per_km)) : "—",
          })),
        }
      : undefined,
    href: { label: "Open fleet", url: "/fleet" },
  };
}

export async function fuelAnomalies(): Promise<Answer> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("fuel_logs")
    .select("filled_at, litres, amount, l_per_100km, variance_pct, station, anomaly_note, vehicles(code), drivers(full_name)")
    .eq("is_anomaly", true)
    .is("deleted_at", null)
    .order("filled_at", { ascending: false });

  const rows = data ?? [];
  const total = rows.reduce((a, r) => a + Number(r.amount ?? 0), 0);

  return {
    headline: rows.length
      ? `${rows.length} fill${rows.length === 1 ? "" : "s"} sit outside the truck's own consumption baseline, worth ${aed(total)}.`
      : "Every fuel fill is within tolerance of its truck's baseline.",
    detail: rows.length
      ? "Each truck is measured against its own history rather than a fleet average, so this is not simply the thirstiest vehicle."
      : undefined,
    table: rows.length
      ? {
          columns: ["Truck", "Driver", "Litres", "L/100km", "Variance", "Cost"],
          rows: rows.map((f) => ({
            Truck: (f.vehicles as { code: string } | null)?.code ?? "—",
            Driver: (f.drivers as { full_name: string } | null)?.full_name ?? "—",
            Litres: round(Number(f.litres)),
            "L/100km": round(Number(f.l_per_100km)),
            Variance: `${Number(f.variance_pct) > 0 ? "+" : ""}${Math.round(Number(f.variance_pct))}%`,
            Cost: aed(Number(f.amount)),
          })),
        }
      : undefined,
    href: { label: "Open fuel", url: "/fuel" },
  };
}

/* -------------------------------- money ---------------------------------- */

export async function owedToUs(): Promise<Answer> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("receivables_aging")
    .select("invoice_no, customer_name, due_on, total, outstanding, days_overdue, bucket")
    .gt("outstanding", 0)
    .order("days_overdue", { ascending: false });

  const rows = data ?? [];
  const total = rows.reduce((a, r) => a + Number(r.outstanding ?? 0), 0);
  const overdue = rows.filter((r) => Number(r.days_overdue) > 0);
  const overdueTotal = overdue.reduce((a, r) => a + Number(r.outstanding ?? 0), 0);

  return {
    headline: total
      ? `Customers owe ${aed(total)}, of which ${aed(overdueTotal)} is past its due date.`
      : "Nothing is outstanding — every invoice has been settled.",
    detail: overdue.length
      ? `The oldest has been overdue ${overdue[0].days_overdue} days. Small fleets run short of cash while their own customers sit on invoices nobody is chasing.`
      : undefined,
    figures: [
      { label: "Outstanding", value: aed(total) },
      { label: "Overdue", value: aed(overdueTotal), hint: `${overdue.length} invoices` },
    ],
    table: rows.length
      ? {
          columns: ["Invoice", "Customer", "Due", "Outstanding", "Overdue by"],
          rows: rows.slice(0, 12).map((r) => ({
            Invoice: r.invoice_no,
            Customer: r.customer_name,
            Due: r.due_on,
            Outstanding: aed(Number(r.outstanding)),
            "Overdue by": Number(r.days_overdue) > 0 ? `${r.days_overdue} days` : "—",
          })),
        }
      : undefined,
    href: { label: "Open invoices", url: "/invoices" },
  };
}

export async function weOwe(): Promise<Answer> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("payables_aging")
    .select("bill_no, vendor_name, due_date, outstanding, days_overdue")
    .gt("outstanding", 0)
    .order("days_overdue", { ascending: false });

  const rows = data ?? [];
  const total = rows.reduce((a, r) => a + Number(r.outstanding ?? 0), 0);

  return {
    headline: total ? `You owe suppliers ${aed(total)}.` : "Nothing is owed to suppliers.",
    table: rows.length
      ? {
          columns: ["Bill", "Supplier", "Due", "Outstanding"],
          rows: rows.slice(0, 12).map((r) => ({
            Bill: r.bill_no,
            Supplier: r.vendor_name,
            Due: r.due_date,
            Outstanding: aed(Number(r.outstanding)),
          })),
        }
      : undefined,
    href: { label: "Open supplier bills", url: "/bills" },
  };
}

export async function monthSoFar(): Promise<Answer> {
  const supabase = await createClient();
  const from = monthStart();
  const to = isoDate();

  const [{ data: pnl }, { data: summary }] = await Promise.all([
    supabase.rpc("profit_and_loss", { p_from: from, p_to: to }),
    supabase.rpc("dashboard_summary", { p_from: from, p_to: to }),
  ]);

  const rows = pnl ?? [];
  const income = rows.filter((r) => r.type === "income").reduce((a, r) => a + Number(r.amount ?? 0), 0);
  const expense = rows.filter((r) => r.type === "expense").reduce((a, r) => a + Number(r.amount ?? 0), 0);
  const net = income - expense;
  const s = (summary ?? {}) as Record<string, number>;

  return {
    headline:
      net >= 0
        ? `The month is ${aed(net)} to the good on ${aed(income)} of income.`
        : `The month is ${aed(Math.abs(net))} down on ${aed(income)} of income.`,
    detail: income
      ? `That is ${round((net / income) * 100)}% net. These figures come from posted journal entries, not from a separate tally.`
      : undefined,
    figures: [
      { label: "Income", value: aed(income) },
      { label: "Costs", value: aed(expense) },
      { label: "Net", value: aed(net) },
      { label: "Trips", value: String(Math.round(s.trip_count ?? 0)) },
    ],
    table: rows.length
      ? {
          columns: ["Account", "Type", "Amount"],
          rows: rows.map((r) => ({
            Account: r.name,
            Type: r.type,
            Amount: aed(Number(r.amount)),
          })),
        }
      : undefined,
    href: { label: "Open financial reports", url: "/financial-reports" },
  };
}

export async function detentionRecovered(): Promise<Answer> {
  if (await hidesMoney()) return noRates;
  const supabase = await createClient();
  const { data } = await supabase
    .from("trip_margin")
    .select("trip_no, planned_for, detention_hours, detention_charge, customer_name")
    .gt("detention_charge", 0)
    .order("detention_charge", { ascending: false });

  const rows = data ?? [];
  const total = rows.reduce((a, r) => a + Number(r.detention_charge ?? 0), 0);
  const hours = rows.reduce((a, r) => a + Number(r.detention_hours ?? 0), 0);

  return {
    headline: total
      ? `${aed(total)} of waiting time has been billed across ${rows.length} trips.`
      : "No detention has been charged yet.",
    detail: total
      ? `That is ${round(hours)} hours the trucks spent standing beyond the free window. It is computed from the driver's own arrival and departure stamps — most fleets never bill it because nobody wrote the time down.`
      : undefined,
    table: rows.length
      ? {
          columns: ["Trip", "Customer", "Waiting", "Charged"],
          rows: rows.slice(0, 12).map((t) => ({
            Trip: t.trip_no,
            Customer: t.customer_name ?? "—",
            Waiting: `${round(Number(t.detention_hours))} h`,
            Charged: aed(Number(t.detention_charge)),
          })),
        }
      : undefined,
    href: { label: "Open trips", url: "/trips" },
  };
}

/* ------------------------------ compliance ------------------------------- */

export async function expiringDocuments(): Promise<Answer> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("document_expiries")
    .select("doc_type, subject, expires_on, days_left, state")
    .in("state", ["expiring", "expired"])
    .order("expires_on");

  const rows = data ?? [];
  const expired = rows.filter((r) => r.state === "expired");

  return {
    headline: rows.length
      ? `${rows.length} documents need attention, ${expired.length} of them already expired.`
      : "Every document is in order for the next 60 days.",
    detail: expired.length
      ? "A truck or driver with an expired document cannot be assigned a trip — the rule stops the mistake rather than reporting it after a checkpoint has."
      : undefined,
    table: rows.length
      ? {
          columns: ["Document", "Belongs to", "Expires", "Days"],
          rows: rows.slice(0, 15).map((d) => ({
            Document: d.doc_type,
            "Belongs to": d.subject,
            Expires: d.expires_on,
            Days:
              Number(d.days_left) < 0
                ? `${Math.abs(Number(d.days_left))} overdue`
                : String(d.days_left),
          })),
        }
      : undefined,
    href: { label: "Open documents", url: "/documents" },
  };
}

export async function unreceiptedSpend(): Promise<Answer> {
  const supabase = await createClient();
  const [{ data: tenant }, { data: expenses }] = await Promise.all([
    supabase.from("tenants").select("receipt_threshold").single(),
    supabase
      .from("expenses")
      .select("spent_on, description, amount, status, method, drivers(full_name)")
      .is("receipt_path", null)
      .is("deleted_at", null)
      .order("amount", { ascending: false }),
  ]);

  const threshold = Number(tenant?.receipt_threshold ?? 0);
  const rows = (expenses ?? []).filter((e) => Number(e.amount) > threshold);
  const total = rows.reduce((a, e) => a + Number(e.amount ?? 0), 0);

  return {
    headline: total
      ? `${aed(total)} has been spent above the ${aed(threshold)} threshold with no receipt attached.`
      : `Everything above ${aed(threshold)} has a receipt.`,
    detail: total
      ? "None of it can be approved until a receipt is attached — the database refuses it. Until then it sits in its own bucket, which is what stops the argument being about anyone's memory."
      : undefined,
    table: rows.length
      ? {
          columns: ["Date", "Description", "Driver", "Status", "Amount"],
          rows: rows.slice(0, 12).map((e) => ({
            Date: e.spent_on,
            Description: e.description,
            Driver: (e.drivers as { full_name: string } | null)?.full_name ?? "Office",
            Status: e.status,
            Amount: aed(Number(e.amount)),
          })),
        }
      : undefined,
    href: { label: "Open expenses", url: "/expenses" },
  };
}

export async function partnerPosition(): Promise<Answer> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("partner_statements")
    .select("*")
    .order("ownership_pct", { ascending: false });

  const rows = data ?? [];
  if (!rows.length) {
    return { headline: "You do not have access to the partner ledger." };
  }

  return {
    headline: `${rows.length} partners, holding ${aed(
      rows.reduce((a, r) => a + Number(r.balance ?? 0), 0),
    )} between them.`,
    detail:
      "Both partners see exactly these figures — there is deliberately no partner-specific view, because a filter here would defeat the whole point of the module.",
    table: {
      columns: ["Partner", "Share", "Capital", "Drawings", "Profit", "Balance"],
      rows: rows.map((p) => ({
        Partner: p.name,
        Share: `${round(Number(p.ownership_pct), 0)}%`,
        Capital: aed(Number(p.capital_in)),
        Drawings: aed(Number(p.drawings)),
        Profit: aed(Number(p.profit_share)),
        Balance: aed(Number(p.balance)),
      })),
    },
    href: { label: "Open partner ledger", url: "/partners" },
  };
}

export async function routeProfitability(): Promise<Answer> {
  if (await hidesMoney()) return noRates;
  const supabase = await createClient();
  const { data } = await supabase
    .from("trip_margin")
    .select("origin, destination, revenue, margin, actual_km")
    .gte("planned_for", daysAgo(90));

  const map = new Map<string, { trips: number; revenue: number; margin: number; km: number }>();
  (data ?? []).forEach((t) => {
    const key = `${t.origin} → ${t.destination}`;
    const e = map.get(key) ?? { trips: 0, revenue: 0, margin: 0, km: 0 };
    e.trips += 1;
    e.revenue += Number(t.revenue ?? 0);
    e.margin += Number(t.margin ?? 0);
    e.km += Number(t.actual_km ?? 0);
    map.set(key, e);
  });

  const rows = [...map.entries()].sort((a, b) => b[1].margin - a[1].margin);
  const best = rows[0];
  const worst = rows[rows.length - 1];

  return {
    headline: best
      ? `${best[0]} is your strongest lane, contributing ${aed(best[1].margin)} over ${best[1].trips} runs.`
      : "No completed trips in the last 90 days.",
    detail:
      worst && best && worst[0] !== best[0]
        ? `${worst[0]} is the weakest at ${aed(worst[1].margin)}. Ranking by contribution rather than revenue is usually what changes someone's mind about a customer.`
        : undefined,
    table: rows.length
      ? {
          columns: ["Lane", "Trips", "Revenue", "Margin", "Margin / km"],
          rows: rows.map(([lane, v]) => ({
            Lane: lane,
            Trips: v.trips,
            Revenue: aed(v.revenue),
            Margin: aed(v.margin),
            "Margin / km": v.km ? aed(v.margin / v.km) : "—",
          })),
        }
      : undefined,
    href: { label: "Open fleet reports", url: "/reports" },
  };
}
