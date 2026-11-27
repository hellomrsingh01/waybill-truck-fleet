"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ThemeToggle } from "@/components/shell/theme-toggle";

export function AccountClosedClient() {
  const router = useRouter();
  const params = useSearchParams();
  const status = params.get("status") === "cancelled" ? "cancelled" : "suspended";

  return (
    <div className="relative grid min-h-screen place-items-center bg-[var(--page)] px-6 py-12">
      <div className="absolute right-5 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-sm">
        <span className="mb-4 grid size-9 place-items-center rounded-md bg-crit-500">
          <ShieldAlert className="size-4 text-white" />
        </span>
        <h1 className="font-display text-[1.5rem] font-bold leading-tight">
          {status === "cancelled" ? "This company is closed" : "This company is suspended"}
        </h1>
        <p className="mt-2 text-[0.9rem] leading-relaxed text-[var(--text-soft)]">
          {status === "cancelled"
            ? "Your company account has been cancelled. Records are retained, but nobody can sign in until an operator restores access."
            : "Sign-in is paused for this company. Contact your operator if you think this is a mistake."}
        </p>
        <button
          type="button"
          onClick={async () => {
            await createClient().auth.signOut();
            router.replace("/login");
            router.refresh();
          }}
          className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-md bg-brand-600 text-[0.9rem] font-medium text-white transition-colors hover:bg-brand-700"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
