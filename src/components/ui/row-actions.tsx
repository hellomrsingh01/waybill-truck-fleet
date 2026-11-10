"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { MoreHorizontal, Pencil, Ban, Loader2, ShieldAlert } from "lucide-react";
import { Modal } from "./modal";
import { Button } from "./primitives";
import type { ActionResult } from "@/lib/action-result";

export type RowAction = {
  label: string;
  /** A rendered element, not a component reference: `extra` is often built in
   *  a Server Component, and a function cannot cross that boundary. */
  icon?: React.ReactNode;
  onSelect: () => void;
  tone?: "default" | "danger";
};

export function RowActions({
  onEdit,
  onVoid,
  extra,
  voidLabel = "Void record",
}: {
  onEdit?: () => void;
  onVoid?: () => void;
  extra?: RowAction[];
  voidLabel?: string;
}) {
  const [open, setOpen] = React.useState(false);

  const items: RowAction[] = [
    ...(onEdit
      ? [{ label: "Edit", icon: <Pencil className="size-3.5" />, onSelect: onEdit }]
      : []),
    ...(extra ?? []),
    ...(onVoid
      ? [
          {
            label: voidLabel,
            icon: <Ban className="size-3.5" />,
            onSelect: onVoid,
            tone: "danger" as const,
          },
        ]
      : []),
  ];
  if (!items.length) return null;

  return (
    <DropdownMenu.Root open={open} onOpenChange={setOpen}>
      <DropdownMenu.Trigger asChild>
        <button
          aria-label="Row actions"
          className="grid size-7 cursor-pointer place-items-center rounded-md text-[var(--text-faint)] transition-colors hover:bg-[var(--surface-sunk)] hover:text-[var(--text)] data-[state=open]:bg-[var(--surface-sunk)]"
        >
          <MoreHorizontal className="size-4" />
        </button>
      </DropdownMenu.Trigger>
      <AnimatePresence>
        {open ? (
          <DropdownMenu.Portal forceMount>
            <DropdownMenu.Content asChild align="end" sideOffset={4} forceMount>
              <motion.div
                initial={{ opacity: 0, y: -4, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.97 }}
                transition={{ duration: 0.13 }}
                className="z-50 min-w-[11rem] overflow-hidden rounded-lg border bg-[var(--surface-raised)] py-1 shadow-lg"
              >
                {items.map((it) => (
                    <DropdownMenu.Item
                      key={it.label}
                      onSelect={it.onSelect}
                      className={
                        it.tone === "danger"
                          ? "flex cursor-pointer items-center gap-2 px-3 py-1.5 text-[0.84rem] text-crit-600 outline-none data-[highlighted]:bg-crit-50 dark:text-crit-300 dark:data-[highlighted]:bg-crit-500/15"
                          : "flex cursor-pointer items-center gap-2 px-3 py-1.5 text-[0.84rem] text-[var(--text-soft)] outline-none data-[highlighted]:bg-[var(--surface-sunk)] data-[highlighted]:text-[var(--text)]"
                      }
                    >
                      {it.icon}
                      {it.label}
                    </DropdownMenu.Item>
                  ))}
              </motion.div>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        ) : null}
      </AnimatePresence>
    </DropdownMenu.Root>
  );
}

/**
 * Voiding, not deleting.
 *
 * Nothing in this product is ever removed — a record is marked void with a
 * reason and an author, and stays visible in the audit trail. The reason is
 * mandatory because "who took this out and why" is exactly the question the
 * partner ledger exists to answer.
 */
export function VoidDialog({
  open,
  onOpenChange,
  label,
  subject,
  action,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  label: string;
  subject: string;
  action: (reason: string) => Promise<ActionResult>;
}) {
  const router = useRouter();
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setReason("");
      setError(null);
    }
  }

  async function run() {
    if (reason.trim().length < 4) {
      setError("Give a reason — it goes on the permanent record.");
      return;
    }
    setBusy(true);
    const res = await action(reason.trim());
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    toast.success("Voided. It stays in the audit trail.");
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={label}
      wide={false}
      error={error}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={run} disabled={busy}>
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
            Void
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-start gap-2.5 rounded-md border border-warn-300/60 bg-warn-50 px-3 py-2.5 dark:bg-warn-500/10">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warn-600 dark:text-warn-300" />
          <p className="text-[0.83rem] text-[var(--text-soft)]">
            This does not delete anything. <strong className="text-[var(--text)]">{subject}</strong>{" "}
            will be marked void and stays visible, with your name and this reason, in the audit
            trail.
          </p>
        </div>
        <label className="flex flex-col">
          <span className="eyebrow mb-1">Reason</span>
          <textarea
            id="void-reason"
            rows={3}
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Duplicate entry — same receipt logged twice"
            className="w-full rounded-md border bg-[var(--surface)] px-2.5 py-2 text-[0.875rem] leading-relaxed outline-none transition-colors focus:border-brand-400"
          />
        </label>
      </div>
    </Modal>
  );
}
