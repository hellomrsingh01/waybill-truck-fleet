import { redirect } from "next/navigation";
import { getPlatformAdmin } from "@/lib/supabase/admin";
import { AdminLoginForm } from "./form";
import { TenantUserNotice } from "./notice";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  // Already an operator? Go straight in.
  const admin = await getPlatformAdmin();
  if (admin) redirect("/admin");

  // Signed in, but as somebody's employee rather than an operator. Say so
  // plainly instead of failing a password they typed correctly.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) return <TenantUserNotice email={user.email ?? ""} />;

  return (
    <div className="grid min-h-screen place-items-center bg-ink-950 px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-md bg-crit-500">
            <svg viewBox="0 0 24 24" className="size-[1.15rem]" fill="none" aria-hidden>
              <path d="M12 3l7 3v5.5c0 4.2-2.9 8.1-7 9.5-4.1-1.4-7-5.3-7-9.5V6l7-3z"
                stroke="white" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
          </span>
          <span>
            <span className="block font-display text-[1.3rem] font-bold leading-none tracking-tight text-white">
              Waybill Platform
            </span>
            <span className="block text-[0.72rem] leading-tight text-ink-400">
              Operator console
            </span>
          </span>
        </div>

        <AdminLoginForm />

        <p className="mt-6 border-t border-ink-800 pt-4 text-[0.75rem] leading-relaxed text-ink-500">
          This console is separate from every customer login and can create,
          suspend and inspect companies. Everything done here is written into the
          affected company&apos;s own audit trail, under your name.
        </p>
      </div>
    </div>
  );
}
