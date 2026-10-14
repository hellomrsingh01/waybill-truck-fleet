"use client";

import * as React from "react";
import { Settings2 } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { EntityForm, type Field, type FormValues } from "@/components/ui/entity-form";
import { updateTenant } from "./actions";

const FIELDS: Field[] = [
  { name: "name", label: "Trading name", required: true, section: "Company" },
  { name: "legal_name", label: "Legal name", section: "Company" },
  { name: "trade_licence", label: "Trade licence", section: "Company" },
  { name: "tax_number", label: "Tax registration number", section: "Company" },
  { name: "country", label: "Country", section: "Company", hint: "Two-letter code, e.g. AE" },
  { name: "timezone", label: "Timezone", section: "Company" },
  {
    name: "tax_label", label: "Tax label", section: "Tax",
    hint: "What it is called on invoices — VAT, GST",
  },
  { name: "tax_rate", label: "Tax rate %", type: "number", step: "0.01", section: "Tax" },
  { name: "base_currency", label: "Reporting currency", section: "Tax" },
  {
    name: "receipt_threshold", label: "Receipt required above", type: "money", section: "Controls",
    hint: "An expense over this cannot be approved without a receipt. Enforced in the database.",
  },
  {
    name: "detention_free_hours", label: "Default free waiting hours", type: "number", step: "0.5",
    section: "Controls", hint: "Used when a customer has no figure of their own",
  },
  { name: "vehicle_limit", label: "Vehicle limit", type: "number", section: "Controls" },
];

export function SettingsButton({ initial }: { initial: FormValues }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)}>
        <Settings2 className="size-3.5" />
        Edit settings
      </Button>
      <EntityForm
        open={open}
        onOpenChange={setOpen}
        title="Company settings"
        description="These values drive tax on invoices, the receipt rule and detention charging."
        fields={FIELDS}
        initial={initial}
        action={updateTenant}
      />
    </>
  );
}
