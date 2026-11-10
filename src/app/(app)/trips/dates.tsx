"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** From/to only. The trips list has no 7/30/90 presets; the chips above this
 *  row are the status groups and must survive a date change. */
export function TripDates({ from, to }: { from: string; to: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [start, setStart] = React.useState(from);
  const [end, setEnd] = React.useState(to);
  const [seen, setSeen] = React.useState(`${from}|${to}`);
  if (seen !== `${from}|${to}`) {
    setSeen(`${from}|${to}`);
    setStart(from);
    setEnd(to);
  }

  function go(nextFrom: string, nextTo: string) {
    const next = new URLSearchParams(params.toString());
    if (DATE.test(nextFrom)) next.set("from", nextFrom);
    else next.delete("from");
    if (DATE.test(nextTo)) next.set("to", nextTo);
    else next.delete("to");
    if (next.get("from") && next.get("to") && next.get("from")! > next.get("to")!) {
      const a = next.get("to")!;
      next.set("to", next.get("from")!);
      next.set("from", a);
    }
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  return (
    <div className="flex items-center gap-1 rounded-lg border bg-[var(--surface)] p-1">
      <input
        type="date"
        aria-label="From"
        value={start}
        onChange={(e) => {
          setStart(e.target.value);
          go(e.target.value, end);
        }}
        className="h-7 rounded-md bg-transparent px-2 text-[0.8rem] font-medium text-[var(--text)] outline-none"
      />
      <span className="text-[0.8rem] text-[var(--text-faint)]" aria-hidden>
        –
      </span>
      <input
        type="date"
        aria-label="To"
        value={end}
        onChange={(e) => {
          setEnd(e.target.value);
          go(start, e.target.value);
        }}
        className="h-7 rounded-md bg-transparent px-2 text-[0.8rem] font-medium text-[var(--text)] outline-none"
      />
    </div>
  );
}
