import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { canAccessPath } from "@/lib/roles";
import { tenantSlugFromHost, hostForTenant } from "@/lib/tenant-host";

/**
 * Refreshes the Supabase session on every request and guards the app routes.
 *
 * Tenancy note: when the address names a company — `alfalah.waybill.app` —
 * this checks that the signed-in user actually belongs to it, and sends them
 * to their own address if not. The host never *grants* anything: row level
 * security scopes every query by `auth_tenant_id()` from the user's own
 * profile, so the data was always correct. What this adds is that the address
 * cannot lie about whose company you are looking at.
 *
 * Where no company is named — localhost, a vercel.app deployment, the apex —
 * the tenant comes from the signed-in user exactly as before.
 */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // The operator console is a separate surface with its own sign-in. A tenant
  // user who wanders in is not bounced here — the console itself checks
  // platform membership and says so, which is a clearer answer than a redirect.
  const isAdminArea = pathname.startsWith("/admin");
  const isAdminLogin = pathname === "/admin/login";
  const isTenantLogin = pathname === "/login";
  // A password-reset link carries its token in the URL fragment, which never
  // reaches the server. Bouncing this route to /login would throw that token
  // away before the browser could exchange it, so it is always let through.
  const isPasswordReset = pathname === "/reset-password";
  const isAccountClosed = pathname === "/account-closed";

  if (!user) {
    if (isAdminLogin || isTenantLogin || isPasswordReset) return response;
    const url = request.nextUrl.clone();
    url.pathname = isAdminArea ? "/admin/login" : "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  /* An owner whose password was set for them by the platform operator is held
     here until they choose their own. Without this the operator would keep a
     working credential for a customer's account indefinitely, which is the
     whole reason that option is allowed to exist. */
  if (user.user_metadata?.must_change_password && !isPasswordReset) {
    const url = request.nextUrl.clone();
    url.pathname = "/reset-password";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Signed in: keep people off the sign-in pages, each back to its own home.
  if (isTenantLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (!isAdminArea && !isPasswordReset) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, tenant_id")
      .eq("id", user.id)
      .maybeSingle();

    const { data: tenant } = profile?.tenant_id
      ? await supabase
          .from("tenants")
          .select("status, plan, slug")
          .eq("id", profile.tenant_id)
          .maybeSingle()
      : { data: null };

    /* The address names a company. Anyone signed in here must be one of its
       people; a user from another company is sent to their own address rather
       than shown this one's chrome around their own data. */
    const hostSlug = tenantSlugFromHost(
      request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
    );
    if (hostSlug && tenant?.slug && hostSlug !== tenant.slug) {
      const url = request.nextUrl.clone();
      url.hostname = hostForTenant(tenant.slug);
      url.port = "";
      return NextResponse.redirect(url);
    }

    if (tenant && tenant.status !== "active") {
      if (!isAccountClosed) {
        const url = request.nextUrl.clone();
        url.pathname = "/account-closed";
        url.search = "";
        url.searchParams.set("status", tenant.status ?? "suspended");
        return NextResponse.redirect(url);
      }
      return response;
    }

    if (isAccountClosed) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }

    if (!canAccessPath(profile?.role, pathname, tenant?.plan)) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
