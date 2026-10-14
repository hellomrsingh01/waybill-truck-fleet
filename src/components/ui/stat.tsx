"use client";

import * as React from "react";
import { motion, useSpring, useTransform } from "motion/react";
import { cn } from "@/lib/cn";
import { money, num, pct } from "@/lib/format";
import type { Tone } from "./primitives";

/** Formatters live here rather than being passed in, because a Server
 *  Component cannot hand a function across the client boundary. */
export type FormatKey = "money" | "int" | "pct" | "km";

const FORMATTERS: Record<FormatKey, (n: number) => string> = {
  money: (n) => money(n),
  int: (n) => num(Math.round(n)),
  pct: (n) => pct(n),
  km: (n) => `${num(Math.round(n))} km`,
};

/**
 * A figure that animates when it *changes*, not when it mounts.
 *
 * Counting up from zero on every mount looks lively and is quietly wrong: the
 * page at rest — server-rendered HTML, a screenshot, a thumbnail, or any
 * viewer whose JavaScript has not run — shows 0 instead of the real number.
 * So the true value is rendered immediately and motion is reserved for an
 * actual update, which is when movement carries information.
 */
export function Counter({
  value,
  format = "int",
  className,
}: {
  value: number;
  format?: FormatKey;
  className?: string;
}) {
  const fmt = FORMATTERS[format];
  const spring = useSpring(value, { stiffness: 110, damping: 22, mass: 0.6 });
  const text = useTransform(spring, (v) => fmt(v));
  const [display, setDisplay] = React.useState(() => fmt(value));
  const mounted = React.useRef(false);

  React.useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return; // first paint already shows the real figure
    }
    spring.set(value);
  }, [value, spring]);

  React.useEffect(() => text.on("change", setDisplay), [text]);

  return <span className={cn("tnum", className)}>{display}</span>;
}

const ACCENT: Record<Tone, string> = {
  neutral: "text-[var(--text)]",
  brand: "text-brand-600 dark:text-brand-300",
  good: "text-good-500 dark:text-good-300",
  warn: "text-warn-500 dark:text-warn-300",
  crit: "text-crit-500 dark:text-crit-300",
};

export function StatTile({
  label,
  value,
  format = "int",
  hint,
  tone = "neutral",
  icon,
  delay = 0,
}: {
  label: string;
  value: number;
  format?: FormatKey;
  hint?: React.ReactNode;
  tone?: Tone;
  icon?: React.ReactNode;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] }}
      className="group relative overflow-hidden rounded-[--radius-card] border bg-[var(--surface)] p-4 shadow-[0_1px_2px_rgba(13,23,30,0.04)]"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="eyebrow">{label}</p>
        {icon ? (
          <span className="text-[var(--text-faint)] transition-colors group-hover:text-brand-500">
            {icon}
          </span>
        ) : null}
      </div>
      <p
        className={cn(
          "mt-2 font-display text-[1.9rem] font-bold leading-none tracking-tight",
          ACCENT[tone],
        )}
      >
        <Counter value={value} format={format} />
      </p>
      {hint ? (
        <p className="mt-1.5 text-[0.8rem] text-[var(--text-soft)]">{hint}</p>
      ) : null}
    </motion.div>
  );
}

/** Staggered fade-in for lists and grids. */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
