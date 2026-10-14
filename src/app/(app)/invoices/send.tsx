"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { sendInvoice } from "../trips/actions";

export function SendInvoiceButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  return (
    <Button
      size="sm"
      variant="secondary"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const res = await sendInvoice(id);
        setBusy(false);
        // The proof-of-delivery gate is a database trigger, so a missing POD
        // surfaces here rather than being silently allowed through.
        if (!res.ok) toast.error(res.error, { duration: 7000 });
        else {
          toast.success("Invoice sent");
          router.refresh();
        }
      }}
    >
      {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
      Send
    </Button>
  );
}
