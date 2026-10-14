import "server-only";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { createClient } from "./server";

/**
 * The service-role client bypasses row level security entirely.
 *
 * It exists for exactly one caller — the platform console — and every function
 * that reaches for it must pass through `requirePlatformAdmin()` first. It is
 * never imported into a page, a tenant action, or anything a browser session
 * can reach.
 */
function serviceClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured");
  return createServiceClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type PlatformAdmin = { id: string; full_name: string; email: string };

/** The signed-in user, if they are an active platform administrator. */
export async function getPlatformAdmin(): Promise<PlatformAdmin | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // Checked with the service role: platform_admins is not readable from a
  // browser session, so a tenant user cannot probe for membership.
  const { data } = await serviceClient()
    .from("platform_admins")
    .select("id, full_name, email")
    .eq("id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  return data ?? null;
}

/** Throws unless the caller is a platform admin. Use at the top of every
 *  action that touches the service client. */
export async function requirePlatformAdmin(): Promise<PlatformAdmin> {
  const admin = await getPlatformAdmin();
  if (!admin) throw new Error("Not a platform administrator");
  return admin;
}

/** Service-role access, gated. Returns the client and the admin identity so
 *  callers can attribute what they do. */
export async function withPlatformAdmin() {
  const admin = await requirePlatformAdmin();
  return { admin, db: serviceClient() };
}
