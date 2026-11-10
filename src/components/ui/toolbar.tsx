"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import Link from "next/link";
import { Search, X, Download, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

/** Filter chips that write to the query string, so a filtered view is a URL
 *  the user can bookmark or send to their partner. */
export function FilterChips({
  param = "view",
  options,
}: {
  param?: string;
  options: { key: string; label: string; count?: number }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const active = params.get(param) ?? options[0]?.key;

  function go(key: string) {
    const next = new URLSearchParams(params.toString());
    if (key === options[0]?.key) next.delete(param);
    else next.set(param, key);
    router.push(`${pathname}?${next.toString()}`, { scroll: false });
  }

  return (
    <div className="flex flex-wrap gap-1 rounded-lg border bg-[var(--surface)] p-1">
      {options.map((o) => {
        const on = active === o.key;
        return (
          <button
            key={o.key}
            onClick={() => go(o.key)}
            className={cn(
              "relative cursor-pointer rounded-md px-2.5 py-1.5 text-[0.8rem] font-medium transition-colors",
              on ? "text-white" : "text-[var(--text-soft)] hover:text-[var(--text)]",
            )}
          >
            {on ? (
              <motion.span
                layoutId={`chips-${param}`}
                transition={{ type: "spring", stiffness: 420, damping: 36 }}
                className="absolute inset-0 rounded-md bg-brand-600"
              />
            ) : null}
            <span className="relative">
              {o.label}
              {o.count !== undefined ? (
                <span className={cn("ml-1.5 tnum", on ? "opacity-75" : "opacity-60")}>
                  {o.count}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function SearchBox({
  placeholder = "Search…",
  param = "q",
}: {
  placeholder?: string;
  param?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [value, setValue] = React.useState(params.get(param) ?? "");

  React.useEffect(() => {
    const t = setTimeout(() => {
      const next = new URLSearchParams(params.toString());
      if (value) next.set(param, value);
      else next.delete(param);
      const qs = next.toString();
      if (qs !== params.toString()) router.push(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--text-faint)]" />
      <input
        id={`toolbar-search-${param}`}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-md border bg-[var(--surface)] pl-8 pr-8 text-[0.85rem] outline-none transition-colors placeholder:text-[var(--text-faint)] focus:border-brand-400"
      />
      {value ? (
        <button
          onClick={() => setValue("")}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 grid size-5 -translate-y-1/2 cursor-pointer place-items-center rounded text-[var(--text-faint)] hover:text-[var(--text)]"
        >
          <X className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}

/** Client-side CSV export of whatever the page is currently showing. */
export function ExportButton({
  rows,
  filename,
}: {
  rows: Record<string, unknown>[];
  filename: string;
}) {
  function run() {
    if (!rows.length) return;
    const cols = Object.keys(rows[0]);
    const esc = (v: unknown) => {
      const s = v === null || v === undefined ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <button
      onClick={run}
      disabled={!rows.length}
      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border bg-[var(--surface)] px-3 text-[0.85rem] font-medium transition-colors hover:bg-[var(--surface-sunk)] disabled:cursor-default disabled:opacity-50"
    >
      <Download className="size-3.5" />
      Export
    </button>
  );
}

/** A dropdown filter that writes to the query string, like FilterChips but for
 *  lists too long to sit in a row of chips. */
export function SelectFilter({
  param,
  allLabel,
  options,
  width = "auto",
}: {
  param: string;
  allLabel: string;
  options: { value: string; label: string }[];
  width?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const value = params.get(param) ?? "";

  function go(next: string) {
    const q = new URLSearchParams(params.toString());
    if (next) q.set(param, next);
    else q.delete(param);
    router.push(`${pathname}?${q.toString()}`, { scroll: false });
  }

  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => go(e.target.value)}
        aria-label={allLabel}
        style={{ width }}
        className={cn(
          "h-9 cursor-pointer appearance-none rounded-md border bg-[var(--surface)] pl-3 pr-8 text-[0.85rem]",
          "font-medium outline-none transition-colors focus:border-brand-400",
          value ? "border-brand-400 text-brand-700 dark:text-brand-300" : "text-[var(--text-soft)]",
        )}
      >
        <option value="">{allLabel}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--text-faint)]" />
    </div>
  );
}

/** Page-level tabs. Links rather than buttons so each tab is a real URL and
 *  the browser's back button does what the user expects. */
export function Tabs({
  param = "tab",
  options,
}: {
  param?: string;
  options: { key: string; label: string; count?: number }[];
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const active = params.get(param) ?? options[0]?.key;

  function href(key: string) {
    const q = new URLSearchParams();
    // Switching tab drops the previous tab's filters — a fuel filter means
    // nothing on a list of documents.
    if (key !== options[0]?.key) q.set(param, key);
    const qs = q.toString();
    return `${pathname}${qs ? `?${qs}` : ""}`;
  }

  return (
    <div className="flex gap-1 border-b">
      {options.map((o) => {
        const on = active === o.key;
        return (
          <Link
            key={o.key}
            href={href(o.key)}
            scroll={false}
            className={cn(
              "relative px-3.5 py-2.5 text-[0.875rem] font-medium transition-colors",
              on ? "text-[var(--text)]" : "text-[var(--text-faint)] hover:text-[var(--text-soft)]",
            )}
          >
            {o.label}
            {o.count !== undefined ? (
              <span className="ml-1.5 rounded bg-[var(--surface-sunk)] px-1.5 py-0.5 text-[0.7rem] tnum">
                {o.count}
              </span>
            ) : null}
            {on ? (
              <motion.span
                layoutId={`tabs-${param}`}
                transition={{ type: "spring", stiffness: 420, damping: 36 }}
                className="absolute inset-x-0 -bottom-px h-[2px] rounded-full bg-brand-600"
              />
            ) : null}
          </Link>
        );
      })}
    </div>
  );
}

/** Pagination over a list the server has already narrowed. The page number
 *  lives in the URL, so a link to page three is a link to page three. */
export function Pagination({
  page,
  pageSize,
  total,
  noun,
  param = "page",
}: {
  page: number;
  pageSize: number;
  total: number;
  noun: string;
  param?: string;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  function href(p: number) {
    const q = new URLSearchParams(params.toString());
    if (p <= 1) q.delete(param);
    else q.set(param, String(p));
    const qs = q.toString();
    return `${pathname}${qs ? `?${qs}` : ""}`;
  }

  // With many pages, show a window around the current one rather than all of
  // them — a fleet of four hundred vehicles is twenty page buttons otherwise.
  const window = Array.from({ length: pages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === pages || Math.abs(p - page) <= 1,
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3">
      <p className="text-[0.8rem] text-[var(--text-faint)]">
        Showing <span className="tnum font-medium text-[var(--text-soft)]">{from}</span> to{" "}
        <span className="tnum font-medium text-[var(--text-soft)]">{to}</span> of{" "}
        <span className="tnum font-medium text-[var(--text-soft)]">{total}</span> {noun}
      </p>
      {pages > 1 ? (
        <div className="flex items-center gap-1">
          <PageLink href={href(page - 1)} disabled={page <= 1}>Previous</PageLink>
          {window.map((p, i) => (
            <React.Fragment key={p}>
              {i > 0 && p - window[i - 1] > 1 ? (
                <span className="px-1 text-[0.8rem] text-[var(--text-faint)]">…</span>
              ) : null}
              <Link
                href={href(p)}
                scroll={false}
                aria-current={p === page ? "page" : undefined}
                className={cn(
                  "grid h-8 min-w-8 place-items-center rounded-md border px-2 text-[0.8rem] tnum font-medium transition-colors",
                  p === page
                    ? "border-brand-600 bg-brand-600 text-white"
                    : "bg-[var(--surface)] text-[var(--text-soft)] hover:bg-[var(--surface-sunk)]",
                )}
              >
                {p}
              </Link>
            </React.Fragment>
          ))}
          <PageLink href={href(page + 1)} disabled={page >= pages}>Next</PageLink>
        </div>
      ) : null}
    </div>
  );
}

function PageLink({
  href,
  disabled,
  children,
}: {
  href: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const cls =
    "grid h-8 place-items-center rounded-md border px-2.5 text-[0.8rem] font-medium transition-colors";
  if (disabled) {
    return (
      <span aria-disabled className={cn(cls, "cursor-not-allowed opacity-40")}>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} scroll={false} className={cn(cls, "bg-[var(--surface)] hover:bg-[var(--surface-sunk)]")}>
      {children}
    </Link>
  );
}
