import { QuoteDocument } from "../document";
import { quoteContext } from "../load";

export const dynamic = "force-dynamic";

export default async function NewQuotationPage() {
  const ctx = await quoteContext();
  return (
    <QuoteDocument
      company={ctx.company}
      country={ctx.country}
      taxRate={ctx.taxRate}
      taxLabel={ctx.taxLabel}
      clients={ctx.clients}
      initial={ctx.draft}
    />
  );
}
