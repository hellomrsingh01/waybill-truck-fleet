"use client";

import { CreateButton } from "@/components/ui/crud";
import { uploadTripFiles } from "@/components/ui/upload";
import type { Field, FormValues } from "@/components/ui/entity-form";

/**
 * The create button, wrapped on the client.
 *
 * `afterSave` is a function, and a function cannot cross from a Server
 * Component into a Client one — the field list and defaults are plain data and
 * travel fine, so only this thin wrapper has to live on the client.
 */
export function NewTripButton({
  fields,
  defaults,
  description = "Assigning a truck or driver whose documents have lapsed is refused. Paperwork attached here is uploaded once the trip exists.",
}: {
  fields: Field[];
  defaults: FormValues;
  description?: string;
}) {
  return (
    <CreateButton
      table="trips"
      label="New trip"
      fields={fields}
      description={description}
      defaults={defaults}
      afterSave={uploadTripFiles}
    />
  );
}
