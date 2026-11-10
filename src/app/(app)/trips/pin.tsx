"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pin } from "lucide-react";
import { cn } from "@/lib/cn";
import { toggleTripPin } from "./actions";

export function PinButton({ tripId, pinned }: { tripId: string; pinned: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <button
      type="button"
      aria-label={pinned ? "Unpin trip" : "Pin trip"}
      aria-pressed={pinned}
      disabled={pending}
      onClick={() =>
        start(async () => {
          await toggleTripPin(tripId, !pinned);
          router.refresh();
        })
      }
      className={cn(
        "mt-0.5 grid size-6 shrink-0 place-items-center rounded-md transition-colors",
        pinned
          ? "text-brand-600 dark:text-brand-300"
          : "text-[var(--text-faint)] hover:bg-[var(--surface-sunk)] hover:text-[var(--text)]",
        pending && "opacity-50",
      )}
    >
      <Pin className={cn("size-3.5", pinned && "fill-current")} />
    </button>
  );
}
