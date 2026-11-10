import * as React from "react";
import { cn } from "@/lib/cn";

/* -------------------------------------------------------------------------- */
/* Surfaces                                                                    */
/* -------------------------------------------------------------------------- */
export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[--radius-card] border bg-[var(--surface)] shadow-[0_1px_2px_rgba(13,23,30,0.04)]",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4 border-b px-5 py-4",
        className,
      )}
    >
      <div className="min-w-0">
        <h2 className="font-display text-[1.05rem] font-semibold leading-tight tracking-[0.005em]">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-0.5 text-[0.85rem] text-[var(--text-soft)]">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Badges — semantic state, never the brand accent                             */
/* -------------------------------------------------------------------------- */
const TONES = {
  neutral: "bg-[var(--surface-sunk)] text-[var(--text-soft)] border-[var(--line)]",
  brand: "bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-900/40 dark:text-brand-200 dark:border-brand-800",
  good: "bg-good-50 text-good-600 border-good-300/60 dark:bg-good-500/15 dark:text-good-300 dark:border-good-500/30",
  warn: "bg-warn-50 text-warn-600 border-warn-300/60 dark:bg-warn-500/15 dark:text-warn-300 dark:border-warn-500/30",
  crit: "bg-crit-50 text-crit-600 border-crit-300/60 dark:bg-crit-500/15 dark:text-crit-300 dark:border-crit-500/30",
} as const;

export type Tone = keyof typeof TONES;

export function Badge({
  tone = "neutral",
  className,
  children,
  dot,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[0.72rem] font-medium leading-5",
        TONES[tone],
        className,
      )}
    >
      {dot ? (
        <span
          className={cn(
            "size-1.5 rounded-full",
            tone === "good" && "bg-good-500",
            tone === "warn" && "bg-warn-500",
            tone === "crit" && "bg-crit-500",
            tone === "brand" && "bg-brand-500",
            tone === "neutral" && "bg-ink-400",
          )}
        />
      ) : null}
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Buttons                                                                     */
/* -------------------------------------------------------------------------- */
const BTN = {
  primary:
    "bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800 shadow-sm",
  secondary:
    "border bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-sunk)]",
  ghost: "text-[var(--text-soft)] hover:bg-[var(--surface-sunk)] hover:text-[var(--text)]",
  danger: "bg-crit-500 text-white hover:bg-crit-600",
} as const;

export function Button({
  variant = "secondary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof BTN;
  size?: "sm" | "md";
}) {
  return (
    <button
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md font-medium transition-all duration-150",
        "disabled:pointer-events-none disabled:opacity-50",
        size === "sm" ? "h-8 px-3 text-[0.82rem]" : "h-9 px-3.5 text-[0.875rem]",
        BTN[variant],
        className,
      )}
      {...props}
    />
  );
}

/* -------------------------------------------------------------------------- */
/* Tables                                                                      */
/* -------------------------------------------------------------------------- */
export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn("w-full min-w-[640px] border-collapse text-[0.875rem]", className)}>
        {children}
      </table>
    </div>
  );
}

export function Th({
  children,
  className,
  align = "left",
  title,
}: {
  children?: React.ReactNode;
  className?: string;
  align?: "left" | "right" | "center";
  /** Spelled-out heading for a column abbreviated to fit, shown on hover. */
  title?: string;
}) {
  return (
    <th
      title={title}
      className={cn(
        "eyebrow border-b bg-[var(--surface-sunk)] px-4 py-2.5 font-semibold",
        align === "right" && "text-right",
        align === "center" && "text-center",
        align === "left" && "text-left",
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  className,
  align = "left",
}: {
  children?: React.ReactNode;
  className?: string;
  align?: "left" | "right" | "center";
}) {
  return (
    <td
      className={cn(
        "border-b px-4 py-2.5 align-middle",
        align === "right" && "text-right tnum",
        align === "center" && "text-center",
        className,
      )}
    >
      {children}
    </td>
  );
}

export function Tr({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn("transition-colors hover:bg-[var(--surface-sunk)]", className)}
      {...props}
    >
      {children}
    </tr>
  );
}

/* -------------------------------------------------------------------------- */
/* Empty state                                                                 */
/* -------------------------------------------------------------------------- */
export function Empty({
  icon,
  title,
  hint,
}: {
  icon?: React.ReactNode;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      {icon ? <div className="mb-3 text-[var(--text-faint)]">{icon}</div> : null}
      <p className="font-display text-[1.05rem] font-semibold">{title}</p>
      {hint ? (
        <p className="mt-1 max-w-sm text-[0.875rem] text-[var(--text-soft)]">{hint}</p>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Page header                                                                 */
/* -------------------------------------------------------------------------- */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-1.5">{eyebrow}</p> : null}
        <h1 className="font-display text-[2rem] font-bold leading-none tracking-[-0.01em]">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-2 max-w-2xl text-[0.95rem] text-[var(--text-soft)]">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="flex shrink-0 gap-2">{action}</div> : null}
    </div>
  );
}
