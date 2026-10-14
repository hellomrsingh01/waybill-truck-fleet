const AED = new Intl.NumberFormat("en-AE", {
  style: "currency",
  currency: "AED",
  maximumFractionDigits: 0,
});
const AED2 = new Intl.NumberFormat("en-AE", {
  style: "currency",
  currency: "AED",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const NUM = new Intl.NumberFormat("en-AE");

export const money = (n: number | null | undefined) => AED.format(Number(n ?? 0));
export const money2 = (n: number | null | undefined) => AED2.format(Number(n ?? 0));
export const num = (n: number | null | undefined, digits = 0) =>
  NUM.format(Number((n ?? 0).toFixed?.(digits) ?? n ?? 0));
export const pct = (n: number | null | undefined, digits = 1) =>
  `${Number(n ?? 0).toFixed(digits)}%`;
export const km = (n: number | null | undefined) => `${NUM.format(Math.round(Number(n ?? 0)))} km`;

/** Postgres hands back a `date` as "2026-09-01", which `new Date()` reads as
 *  UTC midnight. Format that in any timezone behind UTC and it renders as the
 *  previous day — an expiry of the 1st shows as the 31st, which on a compliance
 *  screen is the difference between legal and not. A date with no time is a
 *  calendar date, so it is built from its own parts and left in local time. */
function calendarDate(d: string | Date) {
  if (typeof d === "string") {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  return new Date(d);
}

export function shortDate(d: string | Date | null | undefined) {
  if (!d) return "—";
  return calendarDate(d).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  });
}

export function fullDate(d: string | Date | null | undefined) {
  if (!d) return "—";
  return calendarDate(d).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** Day and month, with the year only when it is not this one. Keeps a dense
 *  table readable without hiding that a certificate was issued in 2024. */
export function dateWithYear(d: string | Date | null | undefined) {
  if (!d) return "—";
  const dt = calendarDate(d);
  return dt.getFullYear() === new Date().getFullYear() ? shortDate(dt) : fullDate(dt);
}

export function dateTime(d: string | Date | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function relative(d: string | Date | null | undefined) {
  if (!d) return "—";
  const diff = Date.now() - new Date(d).getTime();
  const mins = Math.round(diff / 60000);
  if (Math.abs(mins) < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (Math.abs(hrs) < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (Math.abs(days) < 30) return `${days}d ago`;
  return fullDate(d);
}

export function hours(n: number | null | undefined) {
  const v = Number(n ?? 0);
  if (v === 0) return "—";
  const h = Math.floor(v);
  const m = Math.round((v - h) * 60);
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

/**
 * A calendar date in the viewer's own timezone, as YYYY-MM-DD.
 *
 * `toISOString()` converts to UTC first, so on 1 September in a timezone ahead
 * of UTC it yields 31 August — which quietly shifts every month boundary, and
 * made "this month" on the reports start a day early.
 */
export function isoDate(d: Date = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** First day of the month a date falls in, as YYYY-MM-DD. */
export function monthStart(d: Date = new Date()) {
  return isoDate(new Date(d.getFullYear(), d.getMonth(), 1));
}

/** N days before a date, as YYYY-MM-DD. */
export function daysAgo(n: number, d: Date = new Date()) {
  return isoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() - n));
}
