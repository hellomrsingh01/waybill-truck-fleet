"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { decideExpense } from "./actions";

export function ApproveExpense({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<"a" | "r" | null>(null);

  async function run(approve: boolean) {
    setBusy(approve ? "a" : "r");
    const res = await decideExpense(id, approve, approve ? undefined : "Rejected by approver");
    setBusy(null);
    if (res.error) {
      // The receipt rule surfaces here as a database error, which is the point:
      // it cannot be bypassed by going around the interface.
      toast.error(res.error, { duration: 6000 });
    } else {
      toast.success(approve ? "Approved" : "Rejected");
      router.refresh();
    }
  }

  return (
    <span className="flex justify-end gap-1">
      <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => run(false)} aria-label="Reject">
        {busy === "r" ? <Loader2 className="size-3.5 animate-spin" /> : <X className="size-3.5" />}
      </Button>
      <Button size="sm" variant="primary" disabled={!!busy} onClick={() => run(true)}>
        {busy === "a" ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
        Approve
      </Button>
    </span>
  );
}
