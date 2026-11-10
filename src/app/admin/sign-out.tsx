"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      onClick={async () => {
        await createClient().auth.signOut();
        router.push("/admin/login");
        router.refresh();
      }}
      className="inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[0.8rem] text-[var(--text-soft)] transition-colors hover:bg-[var(--surface-sunk)] hover:text-[var(--text)]"
    >
      <LogOut className="size-3.5" /> Sign out
    </button>
  );
}
