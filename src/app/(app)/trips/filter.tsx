"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";

const TABS = [
  { key: "all", label: "All" },
  { key: "live", label: "On the road" },
  { key: "unbilled", label: "Delivered, not invoiced" },
  { key: "under_rate", label: "Below rate card" },
];

export function TripFilter({ active, showRate = true }: { active: string; showRate?: boolean }) {
  const params = useSearchParams();

  function href(key: string) {
    const next = new URLSearchParams(params.toString());
    if (key === "all") next.delete("state");
    else next.set("state", key);
    const qs = next.toString();
    return qs ? `/trips?${qs}` : "/trips";
  }

  return (
    <div className="flex gap-1 rounded-lg border bg-[var(--surface)] p-1">
      {(showRate ? TABS : TABS.filter((t) => t.key !== "under_rate" && t.key !== "unbilled")).map((t) => {
        const on = active === t.key;
        return (
          <Link
            key={t.key}
            href={href(t.key)}
            className={cn(
              "relative rounded-md px-3 py-1.5 text-[0.82rem] font-medium transition-colors",
              on ? "text-white" : "text-[var(--text-soft)] hover:text-[var(--text)]",
            )}
          >
            {on ? (
              <motion.span
                layoutId="trip-filter"
                transition={{ type: "spring", stiffness: 400, damping: 34 }}
                className="absolute inset-0 rounded-md bg-brand-600"
              />
            ) : null}
            <span className="relative">{t.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
