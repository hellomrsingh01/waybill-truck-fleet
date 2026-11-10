"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { EntityForm, type Field, type FormValues } from "./entity-form";
import { RowActions, VoidDialog, type RowAction } from "./row-actions";
import { Button } from "./primitives";
import { saveRecord, voidRecord, type CrudTable } from "@/lib/crud";
import { submitTripChange } from "@/app/(app)/trips/actions";

/** "New …" button plus the form behind it. */
export function CreateButton({
  table,
  label,
  title,
  description,
  fields,
  defaults,
  size = "md",
  submitLabel,
  wide = true,
  afterSave,
  icon,
  look,
}: {
  table: CrudTable;
  label: string;
  title?: string;
  description?: string;
  fields: Field[];
  defaults?: FormValues;
  size?: "sm" | "md";
  submitLabel?: string;
  wide?: boolean;
  /** Runs with the new record's id — see EntityForm. Used by trips to upload
   *  paperwork once there is a trip to hang it on. */
  afterSave?: (id: string, files: File[]) => Promise<string | void>;
  icon?: React.ReactNode;
  look?: "default" | "plain";
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button variant="primary" size={size} onClick={() => setOpen(true)}>
        <Plus className="size-3.5" />
        {label}
      </Button>
      <EntityForm
        open={open}
        onOpenChange={setOpen}
        title={title ?? label}
        description={description}
        fields={fields}
        initial={defaults}
        submitLabel={submitLabel}
        wide={wide}
        action={(values) => saveRecord(table, values)}
        afterSave={afterSave}
        icon={icon}
        look={look}
      />
    </>
  );
}

/** Per-row edit and void, sharing the same field list as the create form. */
export function RowMenu({
  table,
  id,
  subject,
  fields,
  initial,
  editTitle,
  voidLabel,
  extra,
  canVoid = true,
  propose = false,
  wide = true,
  icon,
  look,
}: {
  table: CrudTable;
  id: string;
  subject: string;
  fields: Field[];
  initial: FormValues;
  editTitle?: string;
  voidLabel?: string;
  extra?: RowAction[];
  canVoid?: boolean;
  /** Driver edit of a live trip: store a proposal instead of writing the row. */
  propose?: boolean;
  wide?: boolean;
  icon?: React.ReactNode;
  look?: "default" | "plain";
}) {
  const [editing, setEditing] = React.useState(false);
  const [voiding, setVoiding] = React.useState(false);

  return (
    <>
      <RowActions
        onEdit={() => setEditing(true)}
        onVoid={canVoid ? () => setVoiding(true) : undefined}
        voidLabel={voidLabel}
        extra={extra}
      />
      <EntityForm
        open={editing}
        onOpenChange={setEditing}
        title={editTitle ?? `Edit ${subject}`}
        fields={fields}
        initial={initial}
        wide={wide}
        icon={icon}
        look={look}
        action={(values) => (propose ? submitTripChange(id, values) : saveRecord(table, values, id))}
      />
      {canVoid ? (
        <VoidDialog
          open={voiding}
          onOpenChange={setVoiding}
          label={voidLabel ?? "Void record"}
          subject={subject}
          action={(reason) => voidRecord(table, id, reason)}
        />
      ) : null}
    </>
  );
}

/** A standalone button that opens a form — for secondary creates like
 *  "Record payment" or "Issue advance" that hang off a row rather than a page. */
export function ActionFormButton({
  table,
  label,
  title,
  description,
  fields,
  defaults,
  variant = "secondary",
  size = "sm",
  icon,
}: {
  table: CrudTable;
  label: string;
  title?: string;
  description?: string;
  fields: Field[];
  defaults?: FormValues;
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md";
  /** A rendered element, e.g. <Banknote className="size-3.5" />. Not a
   *  component reference — a function cannot cross the server/client boundary. */
  icon?: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button variant={variant} size={size} onClick={() => setOpen(true)}>
        {icon}
        {label}
      </Button>
      <EntityForm
        open={open}
        onOpenChange={setOpen}
        title={title ?? label}
        description={description}
        fields={fields}
        initial={defaults}
        action={(values) => saveRecord(table, values)}
      />
    </>
  );
}
