import { QuoteDocument } from "../document";
import { quoteContext } from "../load";
import { createClient } from "@/lib/supabase/server";
import { canWriteOps } from "@/lib/roles";

export const dynamic = "force-dynamic";

export default async function QuotationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await quoteContext(id);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  return (
    <QuoteDocument
      company={ctx.company}
      country={ctx.country}
      taxRate={ctx.taxRate}
      taxLabel={ctx.taxLabel}
      clients={ctx.clients}
      initial={ctx.draft}
      readOnly={!canWriteOps(me?.role)}
    />
  );
}
