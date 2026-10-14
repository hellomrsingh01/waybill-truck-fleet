"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  error,
  wide,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Rendered outside the scrolling body so a failure is never below the fold. */
  error?: string | null;
  wide?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open ? (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="fixed inset-0 z-50 bg-ink-950/50 backdrop-blur-[2px]"
              />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount>
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.99 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  "fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border bg-[var(--surface)] shadow-2xl",
                  wide ? "max-w-3xl" : "max-w-xl",
                )}
              >
                <div className="flex items-start justify-between gap-4 border-b px-5 py-3.5">
                  <div className="min-w-0">
                    <Dialog.Title className="font-display text-[1.15rem] font-semibold leading-tight">
                      {title}
                    </Dialog.Title>
                    {description ? (
                      <Dialog.Description className="mt-0.5 text-[0.84rem] text-[var(--text-soft)]">
                        {description}
                      </Dialog.Description>
                    ) : null}
                  </div>
                  <Dialog.Close className="-mr-1 grid size-7 shrink-0 place-items-center rounded-md text-[var(--text-faint)] transition-colors hover:bg-[var(--surface-sunk)] hover:text-[var(--text)]">
                    <X className="size-4" />
                    <span className="sr-only">Close</span>
                  </Dialog.Close>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

                {error ? (
                  <p className="border-t border-crit-300/60 bg-crit-50 px-5 py-2.5 text-[0.84rem] text-crit-600 dark:bg-crit-500/15 dark:text-crit-300">
                    {error}
                  </p>
                ) : null}

                {footer ? (
                  <div className="flex items-center justify-end gap-2 border-t bg-[var(--surface-sunk)] px-5 py-3">
                    {footer}
                  </div>
                ) : null}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        ) : null}
      </AnimatePresence>
    </Dialog.Root>
  );
}
