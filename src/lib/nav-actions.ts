"use server";

import { createClient } from "@/lib/supabase/server";
import { GROUPS, itemFor, type NavLayout } from "@/lib/nav";

/* --------------------------------------------------------------------------
   Saving a sidebar.

   This deliberately does not go through `saveRecord`: that writer exists for
   business records, which are audited, voided rather than deleted, and
   revalidate the pages they appear on. A sidebar is none of those things —
   it is one person's furniture. It gets its own narrow door.
   -------------------------------------------------------------------------- */

/** Rebuild the payload from what the catalogue says exists, so nothing the
 *  client invents reaches the database — not a group key, not an href. */
function sanitise(raw: NavLayout): NavLayout {
  const seen = new Set<string>();

  const groups = (Array.isArray(raw?.groups) ? raw.groups : [])
    .filter((g) => g && GROUPS.some((x) => x.key === g.key))
    .filter((g) => {
      if (seen.has(g.key)) return false;
      seen.add(g.key);
      return true;
    })
    .map((g) => ({
      key: g.key,
      open: g.open !== false,
      items: (Array.isArray(g.items) ? g.items : []).filter((href) => {
        const item = itemFor(href);
        return Boolean(item) && !item!.pinned;
      }),
    }));

  const favourites = (Array.isArray(raw?.favourites) ? raw.favourites : [])
    .filter((href) => {
      const item = itemFor(href);
      return Boolean(item) && !item!.pinned;
    })
    .slice(0, 12);

  return { favourites, groups };
}

export async function saveNavLayout(layout: NavLayout) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  // RLS shows every profile in the caller's own tenant, so this must filter by
  // the signed-in user or it matches all of them and fails.
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .single();
  if (!profile?.tenant_id) return;

  await supabase.from("nav_preferences").upsert(
    {
      tenant_id: profile.tenant_id,
      profile_id: user.id,
      layout: sanitise(layout),
    },
    { onConflict: "tenant_id,profile_id" },
  );

  // No revalidatePath: the sidebar the person is looking at is already correct,
  // and busting the route cache would reload every page they have visited to
  // change nothing.
}

export async function resetNavLayout() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("nav_preferences").delete().eq("profile_id", user.id);
}
