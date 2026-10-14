"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Moon, Sun, LogOut, ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  createClient,
  sessionOnly,
  applySessionOnlyCookies,
} from "@/lib/supabase/client";
import { initials } from "@/lib/format";
import { cn } from "@/lib/cn";

/* The <html> class is the source of truth — an inline script in the document
   head sets it before first paint so there is no flash. Subscribing to it is
   what useSyncExternalStore is for; mirroring it into state inside an effect
   would render one frame with the wrong icon. */
const themeListeners = new Set<() => void>();

function useIsDark() {
  return React.useSyncExternalStore(
    (onChange) => {
      themeListeners.add(onChange);
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", onChange);
      return () => {
        themeListeners.delete(onChange);
        mq.removeEventListener("change", onChange);
      };
    },
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
}

export function Topbar({
  name,
  role,
  tenant,
}: {
  name: string;
  role: string;
  tenant: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const dark = useIsDark();

  /* Someone who unticked "remember me" gets a session cookie, but every token
     refresh writes the long-lived one back. This is the only component on
     every signed-in page, so it is where that gets undone again. */
  React.useEffect(() => {
    if (!sessionOnly()) return;
    const { data } = createClient().auth.onAuthStateChange((event) => {
      if (event === "TOKEN_REFRESHED" || event === "SIGNED_IN") {
        applySessionOnlyCookies();
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  function toggleTheme() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    themeListeners.forEach((fn) => fn());
    try {
      localStorage.setItem("wb-theme", next ? "dark" : "light");
    } catch {
      // private window or blocked storage — the toggle still works for this session
    }
  }

  async function signOut() {
    await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b bg-[var(--surface)]/85 px-5 backdrop-blur-md">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="font-display text-[0.95rem] font-semibold tracking-tight">
          {tenant}
        </span>
        <span className="rounded border px-1.5 py-px text-[0.68rem] font-medium uppercase tracking-wider text-[var(--text-faint)]">
          Production
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          onClick={toggleTheme}
          aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
          className="grid size-8 place-items-center rounded-md text-[var(--text-soft)] transition-colors hover:bg-[var(--surface-sunk)] hover:text-[var(--text)]"
        >
          {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>

        <div className="relative">
          <button
            onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-2 rounded-md py-1 pl-1 pr-2 transition-colors hover:bg-[var(--surface-sunk)]"
          >
            <span className="grid size-7 place-items-center rounded-full bg-brand-600 text-[0.72rem] font-semibold text-white">
              {initials(name)}
            </span>
            <span className="hidden text-left sm:block">
              <span className="block text-[0.82rem] font-medium leading-tight">{name}</span>
              <span className="block text-[0.7rem] capitalize leading-tight text-[var(--text-faint)]">
                {role}
              </span>
            </span>
            <ChevronDown
              className={cn(
                "size-3.5 text-[var(--text-faint)] transition-transform",
                open && "rotate-180",
              )}
            />
          </button>

          <AnimatePresence>
            {open ? (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 z-20 mt-1.5 w-48 overflow-hidden rounded-lg border bg-[var(--surface-raised)] py-1 shadow-lg"
                >
                  <button
                    onClick={signOut}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[0.85rem] text-[var(--text-soft)] transition-colors hover:bg-[var(--surface-sunk)] hover:text-[var(--text)]"
                  >
                    <LogOut className="size-3.5" />
                    Sign out
                  </button>
                </motion.div>
              </>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
