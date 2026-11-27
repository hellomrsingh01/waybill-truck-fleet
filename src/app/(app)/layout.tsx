import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Nav } from "@/components/shell/nav";
import { Topbar } from "@/components/shell/topbar";
import { canAccessPath, hidesMoney, isMechanic, navHrefsForRoleAndPlan } from "@/lib/roles";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, tenant_id")
    .eq("id", user.id)
    .single();

  const { data: tenant } = await supabase
    .from("tenants")
    .select("name, slug, plan")
    .single();

  // This person's sidebar, read here so it arrives in their order rather than
  // rearranging itself after the page has painted. RLS scopes the row to them.
  const { data: navPrefs } = await supabase
    .from("nav_preferences")
    .select("layout")
    .eq("profile_id", user.id)
    .maybeSingle();

  const moneyHidden = hidesMoney(profile?.role);
  const mechanic = isMechanic(profile?.role);

  let expiringDocsQuery = supabase.from("document_expiries")
    .select("id", { count: "exact", head: true })
    .in("state", ["expiring", "expired"]);
  if (mechanic) expiringDocsQuery = expiringDocsQuery.eq("owner_kind", "vehicle");

  // Badge counts: things that need a human to do something.
  const [
    { count: pendingExpenses }, { count: expiringDocs },
    { count: openDisputes }, { count: openFines },
    { count: pendingBills }, { count: openQuotes },
  ] = await Promise.all([
    supabase.from("expenses").select("id", { count: "exact", head: true })
      .eq("status", "submitted").is("deleted_at", null),
    expiringDocsQuery,
    moneyHidden || !canAccessPath(profile?.role, "/partners", tenant?.plan)
      ? Promise.resolve({ count: 0 })
      : supabase.from("entry_disputes").select("id", { count: "exact", head: true })
          .eq("status", "open"),
    supabase.from("traffic_fines").select("id", { count: "exact", head: true })
      .not("status", "in", "(paid,waived)").is("deleted_at", null),
    moneyHidden
      ? Promise.resolve({ count: 0 })
      : supabase.from("supplier_bills").select("id", { count: "exact", head: true })
          .eq("status", "pending").is("deleted_at", null),
    moneyHidden
      ? Promise.resolve({ count: 0 })
      : supabase.from("quotations").select("id", { count: "exact", head: true })
          .eq("status", "sent").is("deleted_at", null),
  ]);

  const counts: Record<string, number> = {
    "/expenses": pendingExpenses ?? 0,
    "/compliance": expiringDocs ?? 0,
    "/documents": expiringDocs ?? 0,
    "/fines": openFines ?? 0,
    ...(!moneyHidden ? {
      "/partners": openDisputes ?? 0,
      "/bills": pendingBills ?? 0,
      "/quotations": openQuotes ?? 0,
    } : {}),
  };

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto bg-nav-bg font-nav lg:flex">
        <Link
          href="/"
          className="flex items-center gap-2.5 px-5 py-5 transition-opacity hover:opacity-80"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-brand-500">
            <svg viewBox="0 0 24 24" className="size-[1.1rem]" fill="none" aria-hidden>
              <path
                d="M3 7.5h10.5v7H3zM13.5 10h4l3 3v1.5h-7z"
                stroke="white"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <circle cx="7" cy="16.5" r="1.7" stroke="white" strokeWidth="1.6" />
              <circle cx="17" cy="16.5" r="1.7" stroke="white" strokeWidth="1.6" />
            </svg>
          </span>
          <span className="min-w-0">
            <span className="block font-display text-[1.15rem] font-bold leading-none tracking-tight text-white">
              Waybill
            </span>
            <span className="block truncate text-[0.68rem] leading-tight text-nav-muted">
              {tenant?.slug ?? "—"}.waybill.app
            </span>
          </span>
        </Link>

        <Nav
          counts={counts}
          saved={navPrefs?.layout ?? null}
          allowedHrefs={navHrefsForRoleAndPlan(profile?.role, tenant?.plan)}
        />

        <div className="mt-auto px-5 py-4">
          <p className="text-[0.68rem] leading-relaxed text-nav-muted">
            Local development build.
            <br />
            Seeded with 90 days of trading.
          </p>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          name={profile?.full_name ?? "—"}
          role={profile?.role ?? "—"}
          tenant={tenant?.name ?? "Waybill"}
        />
        <main className="flex-1 px-5 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
