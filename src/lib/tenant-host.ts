/* ---------------------------------------------------------------------------
   Which company is this hostname asking for?

   `alfalah.waybill.app` → "alfalah". Everything else → null, meaning "no
   company named in the address, resolve from the signed-in user as before".

   This narrows; it never grants. Row level security decides what a request can
   read, from `auth_tenant_id()` on the user's own profile — the hostname has no
   say in it. What this adds is honesty: without it, signing in at one company's
   address and landing in another's data looks like a leak even though the data
   was always correctly scoped.
   --------------------------------------------------------------------------- */

/** Mirrors the `reserved_slugs` table. Kept here so the middleware needs no
 *  query; `provision_tenant` enforces the real list, so the worst a drift can
 *  cause is a needless redirect, never a wrong tenant. */
const RESERVED = new Set([
  "admin", "api", "app", "assets", "auth", "billing", "blog", "cdn", "console",
  "dashboard", "demo", "dev", "docs", "files", "ftp", "help", "imap",
  "internal", "login", "mail", "media", "ns1", "ns2", "portal", "sandbox",
  "secure", "smtp", "staging", "static", "status", "support", "test",
  "waybill", "www",
]);

/** The same shape `provision_tenant` accepts, so a host can never name a slug
 *  the platform would not have issued. */
const SLUG = /^[a-z0-9]([a-z0-9-]{1,61}[a-z0-9])?$/;

export function tenantSlugFromHost(
  rawHost: string | null | undefined,
  rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "waybill.app",
): string | null {
  if (!rawHost) return null;

  // Hosts arrive with a port in development and, behind a proxy, sometimes as
  // a comma-separated list. Take the first and drop the port.
  const host = rawHost.split(",")[0].trim().toLowerCase().split(":")[0];
  if (!host) return null;

  // Local development has no wildcard DNS, and Vercel's own domains carry
  // deployment ids rather than company names. Neither names a company.
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return null;
  if (host.endsWith(".localhost")) return null;
  if (host === "vercel.app" || host.endsWith(".vercel.app")) return null;

  const root = rootDomain.toLowerCase();
  if (host === root) return null;              // the apex is the marketing site
  if (!host.endsWith(`.${root}`)) return null; // some other domain entirely

  const label = host.slice(0, -(root.length + 1));
  // Only a single label counts. `a.b.waybill.app` is not a company.
  if (!label || label.includes(".")) return null;
  if (RESERVED.has(label)) return null;
  if (!SLUG.test(label)) return null;

  return label;
}

/** The address a given company signs in at. */
export function hostForTenant(
  slug: string,
  rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "waybill.app",
) {
  return `${slug}.${rootDomain}`;
}
