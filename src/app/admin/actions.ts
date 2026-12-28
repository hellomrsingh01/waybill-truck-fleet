"use server";

import { revalidatePath } from "next/cache";
import { withPlatformAdmin } from "@/lib/supabase/admin";
import { ok, fail, type ActionResult } from "@/lib/action-result";
import { PLANS, isTenantPlan } from "@/lib/plans";
import { USER_ROLES, type UserRole } from "@/lib/roles";
import { MIN_OWNER_PASSWORD } from "./limits";

export type ProvisionInput = {
  slug: string;
  name: string;
  legal_name?: string;
  country: string;
  admin_name: string;
  admin_email: string;
  /** How the owner gets in: an emailed invitation they complete themselves,
   *  or a password the operator sets on the call. */
  owner_mode: "invite" | "password";
  admin_password?: string;
  plan: string;
  vehicle_limit: string;
};


/**
 * Put a new haulage company on the platform.
 *
 * One call creates the tenant, seeds its chart of accounts, expense categories
 * and country defaults, and invites its first owner. The tenant's own audit
 * trail opens with a line naming the operator who did it.
 */
export async function provisionTenant(
  input: ProvisionInput,
): Promise<ActionResult<{ id: string; slug: string }>> {
  try {
    const { admin, db } = await withPlatformAdmin();

    const slug = input.slug.trim().toLowerCase();
    if (!/^[a-z0-9]([a-z0-9-]{1,61}[a-z0-9])?$/.test(slug)) {
      return fail("The subdomain may use lowercase letters, digits and hyphens only.");
    }
    if (!input.admin_email.trim()) return fail("An owner email is required");

    const { data: tenantId, error } = await db.rpc("provision_tenant", {
      p_slug: slug,
      p_name: input.name.trim(),
      p_country: input.country,
      p_admin_name: input.admin_name.trim(),
      p_actor: admin.id,
      p_actor_name: admin.full_name,
      p_legal_name: input.legal_name?.trim() || undefined,
      p_plan: (input.plan || "trial") as never,
      p_vehicle_limit: Number(input.vehicle_limit) || 5,
    });
    if (error) throw error;

    /* Get the first owner an account, one of two ways.
     *
     * Inviting is the better default: the operator never learns the customer's
     * password. Setting one is for the sales call where the owner is in the
     * room and an email round-trip would stall the handover — so the account
     * is flagged `must_change_password`, and the app holds them at the change
     * screen until they pick their own. Without that flag this feature would
     * leave the operator holding a live customer credential indefinitely. */
    const email = input.admin_email.trim();
    const fullName = input.admin_name.trim();
    const settingPassword = input.owner_mode === "password";

    let ownerId: string;

    if (settingPassword) {
      const pw = input.admin_password ?? "";
      if (pw.length < MIN_OWNER_PASSWORD) {
        return ok(
          { id: tenantId as string, slug },
          `${input.name} created, but no owner account — the password was shorter than ${MIN_OWNER_PASSWORD} characters. Add the owner from the tenant row.`,
        );
      }
      const { data: created, error: createErr } = await db.auth.admin.createUser({
        email,
        password: pw,
        email_confirm: true, // no inbox round-trip; that is the point here
        user_metadata: { full_name: fullName, must_change_password: true },
      });
      if (createErr || !created?.user) {
        return ok(
          { id: tenantId as string, slug },
          `${input.name} created. The owner account could not be made (${createErr?.message ?? "unknown error"}) — add them from the tenant row.`,
        );
      }
      ownerId = created.user.id;
    } else {
      const { data: invited, error: inviteErr } = await db.auth.admin.inviteUserByEmail(
        email,
        { data: { full_name: fullName } },
      );
      if (inviteErr || !invited?.user) {
        // The company exists; only the invite failed. Say which, rather than
        // leaving the operator guessing whether to retry the whole thing.
        return ok(
          { id: tenantId as string, slug },
          `${input.name} created. The owner invite could not be sent (${inviteErr?.message ?? "unknown error"}) — resend it from the tenant row.`,
        );
      }
      ownerId = invited.user.id;
    }

    const { error: profileErr } = await db.from("profiles").insert({
      id: ownerId,
      tenant_id: tenantId as string,
      full_name: fullName,
      email,
      role: "owner",
    });
    if (profileErr) throw profileErr;

    /* The audit line records *that* a password was set, never the password.
     * provision_tenant has already opened the trail; this adds how the owner
     * was let in, which is the part an auditor would ask about. */
    await db.rpc("log_platform_access", {
      p_tenant: tenantId as string,
      p_actor: admin.id,
      p_actor_name: admin.full_name,
      p_what: settingPassword
        ? `Owner ${email} created with a password set by the operator — must change it at first sign-in`
        : `Owner invitation sent to ${email}`,
    });

    revalidatePath("/admin");
    return ok(
      { id: tenantId as string, slug },
      settingPassword
        ? `${input.name} is live at ${slug}. ${fullName} can sign in now and will be asked to change the password.`
        : `${input.name} is live at ${slug}`,
    );
  } catch (e) {
    return fail(e);
  }
}

export async function setTenantStatus(
  tenantId: string,
  status: "active" | "suspended" | "cancelled",
  reason: string,
): Promise<ActionResult> {
  try {
    const { admin, db } = await withPlatformAdmin();
    if (reason.trim().length < 4) {
      return fail("Give a reason — it goes into the tenant's own audit trail.");
    }
    const { error } = await db.rpc("set_tenant_status", {
      p_tenant: tenantId,
      p_status: status as never,
      p_reason: reason.trim(),
      p_actor: admin.id,
      p_actor_name: admin.full_name,
    });
    if (error) throw error;
    revalidatePath("/admin");
    return ok(undefined, status === "active" ? "Reactivated" : `Marked ${status}`);
  } catch (e) {
    return fail(e);
  }
}

/** Resend the owner invitation for a tenant that has no active users yet. */
export async function resendOwnerInvite(
  tenantId: string,
  email: string,
  fullName: string,
): Promise<ActionResult> {
  try {
    const { admin, db } = await withPlatformAdmin();
    const { data: invited, error } = await db.auth.admin.inviteUserByEmail(email.trim(), {
      data: { full_name: fullName.trim() },
    });
    if (error) throw error;

    const { data: existing } = await db
      .from("profiles")
      .select("id")
      .eq("id", invited.user.id)
      .maybeSingle();

    if (!existing) {
      const { error: pErr } = await db.from("profiles").insert({
        id: invited.user.id,
        tenant_id: tenantId,
        full_name: fullName.trim(),
        email: email.trim(),
        role: "owner",
      });
      if (pErr) throw pErr;
    }

    await db.rpc("log_platform_access", {
      p_tenant: tenantId,
      p_actor: admin.id,
      p_actor_name: admin.full_name,
      p_what: `Owner invitation sent to ${email.trim()}`,
    });

    revalidatePath("/admin");
    return ok(undefined, `Invitation sent to ${email.trim()}`);
  } catch (e) {
    return fail(e);
  }
}

export async function updateTenantPlan(
  tenantId: string,
  plan: string,
  vehicleLimit: string,
  reason: string,
): Promise<ActionResult> {
  try {
    const { admin, db } = await withPlatformAdmin();
    if (!isTenantPlan(plan) || !PLANS.includes(plan)) {
      return fail("Unknown plan");
    }
    const limit = Number(vehicleLimit);
    if (!Number.isFinite(limit) || limit < 1) {
      return fail("Vehicle limit must be at least 1");
    }
    const { error } = await db.rpc("update_tenant_plan", {
      p_tenant: tenantId,
      p_plan: plan,
      p_vehicle_limit: limit,
      p_actor: admin.id,
      p_actor_name: admin.full_name,
      p_reason: reason.trim() || undefined,
    });
    if (error) throw error;
    revalidatePath("/admin");
    revalidatePath(`/admin/tenants/${tenantId}`);
    return ok(undefined, `Plan set to ${plan} (${limit} vehicles)`);
  } catch (e) {
    return fail(e);
  }
}

export async function setTenantUserRole(
  tenantId: string,
  profileId: string,
  role: string,
): Promise<ActionResult> {
  try {
    const { admin, db } = await withPlatformAdmin();
    if (!(USER_ROLES as readonly string[]).includes(role)) {
      return fail("Unknown role");
    }
    const { error } = await db.rpc("set_tenant_user_role", {
      p_tenant: tenantId,
      p_profile: profileId,
      p_role: role as UserRole,
      p_actor: admin.id,
      p_actor_name: admin.full_name,
    });
    if (error) throw error;
    revalidatePath(`/admin/tenants/${tenantId}`);
    revalidatePath("/admin");
    return ok(undefined, `Role updated to ${role}`);
  } catch (e) {
    return fail(e);
  }
}

/**
 * Set a new password for somebody at a customer company.
 *
 * This is the "our owner is locked out and the reset email is not arriving"
 * call. It is the same bargain as setting the first owner's password at
 * provisioning, and it is only defensible because of the same second half:
 * the account is flagged `must_change_password`, the middleware holds that
 * user at /reset-password on every route, and the reset page clears the flag
 * in the same `updateUser` call that sets their chosen password. Remove
 * either piece and the operator is left holding a live customer credential.
 *
 * Two things this deliberately does not do: it never writes the password
 * anywhere but the auth table's hash — the audit line records *that* one was
 * set, never the value — and it refuses any account that is not a member of
 * the tenant named in the URL, because the service role would otherwise
 * happily reset anyone on the platform.
 */
export async function resetTenantUserPassword(
  tenantId: string,
  profileId: string,
  password: string,
): Promise<ActionResult> {
  try {
    const { admin, db } = await withPlatformAdmin();
    if (password.length < MIN_OWNER_PASSWORD) {
      return fail(`The password needs at least ${MIN_OWNER_PASSWORD} characters.`);
    }

    // Scope the target to this company before touching auth. Platform admins
    // hold no profile row in any tenant, so this also keeps the console from
    // being turned on an operator account.
    const { data: profile, error: lookupErr } = await db
      .from("profiles")
      .select("id, email, full_name")
      .eq("id", profileId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (lookupErr) throw lookupErr;
    if (!profile) return fail("That person is not in this company.");

    const { data: operator } = await db
      .from("platform_admins")
      .select("id")
      .eq("id", profileId)
      .maybeSingle();
    if (operator) return fail("That is an operator account — reset it from Supabase, not here.");

    /* GoTrue merges the keys given here into the existing metadata rather than
       replacing it, so `full_name` survives. The reset page relies on the same
       merge to clear the flag without losing the name. */
    const { error } = await db.auth.admin.updateUserById(profile.id, {
      password,
      user_metadata: { must_change_password: true },
    });
    if (error) throw error;

    await db.rpc("log_platform_access", {
      p_tenant: tenantId,
      p_actor: admin.id,
      p_actor_name: admin.full_name,
      p_what:
        `Password reset for ${profile.email ?? profile.full_name}` +
        " — must change it at next sign-in",
    });

    revalidatePath(`/admin/tenants/${tenantId}`);
    return ok(
      undefined,
      `Password set for ${profile.full_name}. They will be asked to change it at next sign-in.`,
    );
  } catch (e) {
    return fail(e);
  }
}

/**
 * Soft-cancel: records stay, people cannot sign in, subdomain is freed so the
 * same trading name can be provisioned again. Plain Reactivate is not enough
 * afterwards, because the subdomain has gone — `restoreTenant` is the way
 * back, and it has to claim an address again.
 */
export async function cancelTenant(
  tenantId: string,
  reason: string,
): Promise<ActionResult> {
  try {
    const { admin, db } = await withPlatformAdmin();
    if (reason.trim().length < 4) {
      return fail("Give a reason — it goes into the tenant's own audit trail.");
    }
    const { error } = await db.rpc("cancel_tenant", {
      p_tenant: tenantId,
      p_actor: admin.id,
      p_actor_name: admin.full_name,
      p_reason: reason.trim(),
    });
    if (error) throw error;
    revalidatePath("/admin");
    revalidatePath(`/admin/tenants/${tenantId}`);
    return ok(undefined, "Company cancelled — records kept, subdomain released");
  } catch (e) {
    return fail(e);
  }
}

/**
 * Undo a soft-cancel.
 *
 * There was no way back from `cancelTenant` by design, not by omission:
 * cancelling frees the trading subdomain so the same name can be sold to
 * somebody else, so restoring has to decide what address the company gets
 * back — and if a new company has since taken it, there is no answer the
 * database can pick on its own. That is what the slug argument is for.
 *
 * Written against the tables rather than as a new SQL function deliberately.
 * A security-definer RPC has to be applied to every environment before the
 * button does anything, and the entire point of this button is that restoring
 * a company should not need a SQL console. Nothing here is weaker for it: the
 * gate is `requirePlatformAdmin()`, the same one every operator action uses,
 * and the database still has the last word on both ways this can go wrong —
 * `tenants_slug_guard` refuses a reserved subdomain and the unique index on
 * `tenants.slug` refuses a collision, so two operators racing cannot hand one
 * address to two companies.
 *
 * The subdomain is taken first and the status flipped second. A failure then
 * leaves the company cancelled rather than live on the wrong address.
 */
export async function restoreTenant(
  tenantId: string,
  slug: string,
  reason: string,
): Promise<ActionResult<{ slug: string }>> {
  try {
    const { admin, db } = await withPlatformAdmin();
    if (reason.trim().length < 4) {
      return fail("Give a reason — it goes into the tenant's own audit trail.");
    }

    const { data: tenant, error: readErr } = await db
      .from("tenants")
      .select("id, name, slug, status")
      .eq("id", tenantId)
      .maybeSingle();
    if (readErr) throw readErr;
    if (!tenant) return fail("Company not found");
    if (tenant.status !== "cancelled") {
      return fail(`${tenant.name} is not cancelled — there is nothing to restore.`);
    }

    // Default to the trading name the cancel took away: cancel appended
    // `-x-<8 hex of id>` to free it, so stripping that gives it back.
    const want = (slug.trim() || tenant.slug.replace(/-x-[a-f0-9]+$/, ""))
      .trim()
      .toLowerCase();

    if (!/^[a-z0-9]([a-z0-9-]{1,61}[a-z0-9])?$/.test(want)) {
      return fail("The subdomain may use lowercase letters, digits and hyphens only.");
    }

    const [{ data: reserved }, { data: clash }] = await Promise.all([
      db.from("reserved_slugs").select("slug").eq("slug", want).maybeSingle(),
      db.from("tenants").select("name").eq("slug", want).neq("id", tenantId).maybeSingle(),
    ]);
    if (reserved) return fail(`"${want}" is a reserved subdomain — choose another.`);
    if (clash) {
      return fail(`"${want}" now belongs to ${clash.name} — choose another subdomain.`);
    }

    const { error: slugErr } = await db
      .from("tenants")
      .update({ slug: want })
      .eq("id", tenantId);
    if (slugErr) throw slugErr;

    // The canonical status path, so the restore is audited the same way every
    // other status change is.
    const { error: statusErr } = await db.rpc("set_tenant_status", {
      p_tenant: tenantId,
      p_status: "active" as never,
      p_reason: reason.trim(),
      p_actor: admin.id,
      p_actor_name: admin.full_name,
    });
    if (statusErr) throw statusErr;

    await db.rpc("log_platform_access", {
      p_tenant: tenantId,
      p_actor: admin.id,
      p_actor_name: admin.full_name,
      p_what: `Company restored from cancelled; subdomain reclaimed as ${want}`,
    });

    revalidatePath("/admin");
    revalidatePath(`/admin/tenants/${tenantId}`);
    return ok({ slug: want }, `${tenant.name} is active again at ${want}`);
  } catch (e) {
    return fail(e);
  }
}

export async function adminSignOut() {
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  await supabase.auth.signOut();
}
