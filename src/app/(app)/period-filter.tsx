"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";

const PRESETS = [
  { key: "mtd", label: "This month" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "90d", label: "90 days" },
] as const;

export type PeriodKey = (typeof PRESETS)[number]["key"] | "custom";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Preset chips plus a from/to pair. A typed range is a URL, same as a chip. */
export function PeriodFilter({
  active,
  from,
  to,
}: {
  active: PeriodKey;
  from: string;
  to: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [start, setStart] = React.useState(from);
  const [end, setEnd] = React.useState(to);
  const [seen, setSeen] = React.useState(`${from}|${to}`);
  if (seen !== `${from}|${to}`) {
    setSeen(`${from}|${to}`);
    setStart(from);
    setEnd(to);
  }

  function goPreset(key: string) {
    const next = new URLSearchParams();
    if (key !== "mtd") next.set("range", key);
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function goCustom(nextFrom: string, nextTo: string) {
    if (!DATE.test(nextFrom) || !DATE.test(nextTo)) return;
    const a = nextFrom <= nextTo ? nextFrom : nextTo;
    const b = nextFrom <= nextTo ? nextTo : nextFrom;
    const next = new URLSearchParams();
    next.set("from", a);
    next.set("to", b);
    router.push(`${pathname}?${next.toString()}`, { scroll: false });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1 rounded-lg border bg-[var(--surface)] p-1">
        {PRESETS.map((o) => {
          const on = active === o.key;
          return (
            <button
              key={o.key}
              type="button"
              onClick={() => goPreset(o.key)}
              className={cn(
                "relative rounded-md px-2.5 py-1.5 text-[0.8rem] font-medium transition-colors",
                on ? "text-white" : "text-[var(--text-soft)] hover:text-[var(--text)]",
              )}
            >
              {on ? (
                <motion.span
                  layoutId="chips-period"
                  transition={{ type: "spring", stiffness: 420, damping: 36 }}
                  className="absolute inset-0 rounded-md bg-brand-600"
                />
              ) : null}
              <span className="relative">{o.label}</span>
            </button>
          );
        })}
      </div>

      <div
        className={cn(
          "flex items-center gap-1 rounded-lg border bg-[var(--surface)] p-1",
          active === "custom" && "bg-brand-50 dark:bg-brand-900/40",
        )}
      >
        <input
          type="date"
          aria-label="From"
          value={start}
          max={end || undefined}
          onChange={(e) => {
            const v = e.target.value;
            setStart(v);
            if (v) goCustom(v, end);
          }}
          className="h-8 rounded-md bg-transparent px-2 text-[0.8rem] font-medium text-[var(--text)] outline-none"
        />
        <span className="text-[0.8rem] text-[var(--text-faint)]" aria-hidden>
          –
        </span>
        <input
          type="date"
          aria-label="To"
          value={end}
          min={start || undefined}
          onChange={(e) => {
            const v = e.target.value;
            setEnd(v);
            if (v) goCustom(start, v);
          }}
          className="h-8 rounded-md bg-transparent px-2 text-[0.8rem] font-medium text-[var(--text)] outline-none"
        />
      </div>
    </div>
  );
}
