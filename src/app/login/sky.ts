"use client";

import * as React from "react";

/** Daylight runs 06:00–18:00 in whoever is looking at it. */
export function skyForNow(now = new Date()) {
  const h = now.getHours();
  return h >= 6 && h < 18 ? "day" : "night";
}

/**
 * Keeps `<html data-sky>` honest.
 *
 * An inline script in the document head sets it before the first paint, which
 * is the only way to avoid a flash of the wrong sky. That script does not run
 * again on a client-side navigation, and it cannot know that a page left open
 * will still be open at sunset — so this re-checks on mount and then at each
 * boundary for as long as the page lives.
 */
export function useSky() {
  React.useEffect(() => {
    const forced = new URLSearchParams(location.search).get("sky");
    if (forced === "day" || forced === "night") {
      document.documentElement.dataset.sky = forced;
      return;
    }

    let timer: ReturnType<typeof setTimeout>;

    const apply = () => {
      document.documentElement.dataset.sky = skyForNow();
      // Sleep until the next 06:00 or 18:00 rather than polling.
      const now = new Date();
      const next = new Date(now);
      next.setMinutes(0, 0, 0);
      next.setHours(now.getHours() < 6 ? 6 : now.getHours() < 18 ? 18 : 30);
      timer = setTimeout(apply, Math.max(1000, next.getTime() - now.getTime()));
    };

    apply();
    return () => clearTimeout(timer);
  }, []);
}
