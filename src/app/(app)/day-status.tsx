"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Picks the day the progress board is about. The choice is a URL, same as the range chips. */
export function DayStatusFilter({ day, today }: { day: string; today: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function setDay(value: string) {
    if (!DATE.test(value)) return;
    const next = new URLSearchParams(params.toString());
    if (value === today) next.delete("day");
    else next.set("day", value);
    next.delete("stage");
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  return (
    <label className="flex h-9 shrink-0 items-center gap-2 rounded-lg border bg-[var(--surface)] px-2.5 text-[0.8rem] font-medium">
      <span className="text-[var(--text-soft)]">Board day</span>
      <input
        type="date"
        aria-label="Board day"
        value={day}
        onChange={(event) => setDay(event.target.value)}
        className="bg-transparent text-[var(--text)] outline-none"
      />
    </label>
  );
}

/** The days inside the selected range that actually have trips, so nobody has to guess a date. */
export function DaysWithTrips({
  days,
  active,
}: {
  days: { date: string; label: string; count: number }[];
  active: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function open(date: string) {
    const next = new URLSearchParams(params.toString());
    next.set("day", date);
    next.delete("stage");
    router.push(`${pathname}?${next.toString()}`, { scroll: false });
  }

  if (!days.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[0.75rem] text-[var(--text-soft)]">Days with trips</span>
      {days.map((item) => {
        const on = item.date === active;
        return (
          <button
            key={item.date}
            type="button"
            onClick={() => open(item.date)}
            className={`h-8 rounded-md border px-2.5 text-[0.78rem] font-medium ${on ? "bg-brand-600 text-white" : "bg-[var(--surface)] text-[var(--text)]"}`}
          >
            {item.label}
            <span className={`ml-1.5 tnum ${on ? "opacity-80" : "text-[var(--text-faint)]"}`}>{item.count}</span>
          </button>
        );
      })}
    </div>
  );
}
