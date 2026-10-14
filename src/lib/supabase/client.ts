import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

/* ---------------------------------------------------------------------------
   "Remember me", and why it takes this much code.

   @supabase/ssr keeps the session in cookies so the server can read it, and it
   writes every one of them with a 400-day Max-Age — spreading your own
   `cookieOptions` and then overriding `maxAge` afterwards, so the option is
   not a way in. Declining to be remembered therefore means re-issuing those
   cookies without an expiry, which is what makes a browser drop them on close.

   It has to be re-applied after a token refresh, because that refresh writes
   the long-lived cookie back. A refresh only happens while a tab is open, and
   the topbar is on every signed-in page, so that is where the listener lives.
   --------------------------------------------------------------------------- */

const FLAG = "wb-session-only";

function isAuthCookie(name: string) {
  return name.startsWith("sb-") && name.includes("auth-token");
}

/** Re-issue the Supabase auth cookies with no Max-Age and no Expires. */
export function applySessionOnlyCookies() {
  if (typeof document === "undefined") return;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  for (const raw of document.cookie.split("; ")) {
    const eq = raw.indexOf("=");
    if (eq < 1) continue;
    const name = raw.slice(0, eq);
    if (isAuthCookie(name)) {
      document.cookie = `${name}=${raw.slice(eq + 1)}; Path=/; SameSite=Lax${secure}`;
    }
  }
}

export function sessionOnly() {
  try {
    return sessionStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
}

/** Called once at sign-in. `sessionStorage` is itself per-tab and dies with the
 *  browser, which is exactly the lifetime being asked for. */
export function setSessionOnly(on: boolean) {
  try {
    if (on) sessionStorage.setItem(FLAG, "1");
    else sessionStorage.removeItem(FLAG);
  } catch {
    /* private mode: the session just persists normally */
  }
  if (on) applySessionOnlyCookies();
}
