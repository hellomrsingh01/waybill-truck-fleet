"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Check, Lock } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { submitPeriod, approvePeriod } from "./actions";

export function SubmitPeriodButton({ year, month }: { year: number; month: number }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  return (
    <Button
      size="sm"
      variant="primary"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const res = await submitPeriod(year, month);
        setBusy(false);
        if (res.error) toast.error(res.error);
        else {
          toast.success("Figures recomputed and sent to both partners for approval");
          router.refresh();
        }
      }}
    >
      {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
      Send for approval
    </Button>
  );
}

export function ApproveButton({
  periodId,
  alreadyApproved,
}: {
  periodId: string;
  alreadyApproved: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  if (alreadyApproved) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[0.8rem] font-medium text-good-500 dark:text-good-300">
        <Check className="size-3.5" /> You approved this
      </span>
    );
  }

  return (
    <Button
      size="sm"
      variant="primary"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const res = await approvePeriod(periodId, true);
        setBusy(false);
        if (res.error) toast.error(res.error);
        else {
          toast.success("Approved. The month closes once every partner has signed.", {
            icon: <Lock className="size-4" />,
          });
          router.refresh();
        }
      }}
    >
      {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
      Approve this month
    </Button>
  );
}
