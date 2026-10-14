"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldAlert, ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/** Signed in, but not as a platform operator. This is a normal thing to happen
 *  on a shared browser, so it gets an explanation and two ways forward. */
export function TenantUserNotice({ email }: { email: string }) {
  const router = useRouter();
  return (
    <div className="grid min-h-screen place-items-center bg-ink-950 px-6 py-12">
      <div className="w-full max-w-sm">
        <span className="mb-4 grid size-9 place-items-center rounded-md bg-warn-500">
          <ShieldAlert className="size-4 text-white" />
        </span>
        <h1 className="font-display text-[1.5rem] font-bold leading-tight text-white">
          That account is not an operator
        </h1>
        <p className="mt-2 text-[0.9rem] leading-relaxed text-ink-400">
          You are signed in as <span className="text-white">{email}</span>, which belongs
          to a company on the platform rather than to the platform itself. The operator
          console is a separate account.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md bg-brand-600 text-[0.9rem] font-medium text-white transition-colors hover:bg-brand-700"
          >
            Go to your company <ArrowRight className="size-4" />
          </Link>
          <button
            onClick={async () => {
              await createClient().auth.signOut();
              router.refresh();
            }}
            className="inline-flex h-10 items-center justify-center rounded-md border border-ink-700 text-[0.9rem] text-ink-300 transition-colors hover:bg-ink-900 hover:text-white"
          >
            Sign out and use an operator account
          </button>
        </div>
      </div>
    </div>
  );
}
