"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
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
      return () => {
        themeListeners.delete(onChange);
      };
    },
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
}

export function ThemeToggle({ className }: { className?: string }) {
  const dark = useIsDark();

  function toggle() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    themeListeners.forEach((fn) => fn());
    try {
      localStorage.setItem("waybill-theme", next ? "dark" : "light");
    } catch {
      /* private window or blocked storage — the toggle still works for this session */
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      className={cn(
        "grid size-8 place-items-center rounded-md text-[var(--text-soft)] transition-colors hover:bg-[var(--surface-sunk)] hover:text-[var(--text)]",
        className,
      )}
    >
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}
