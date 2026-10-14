import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/stat";
import { INTENTS } from "@/lib/assistant/intents";
import { assistantStatus } from "./actions";
import { AssistantChat } from "./chat";

export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  const supabase = await createClient();
  const [{ data: tenant }, status] = await Promise.all([
    supabase.from("tenants").select("name").single(),
    assistantStatus(),
  ]);

  // Field definitions are data, so they cross to the client fine — the run
  // functions stay on the server where the database credentials are.
  const suggestions = INTENTS.map((i) => ({
    id: i.id,
    prompt: i.prompt,
    blurb: i.blurb,
    group: i.group,
  }));

  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader
        eyebrow="Assistant"
        title="Ask about the fleet"
        subtitle="The questions below run straight against your own data — exact figures, no guessing. With an API key configured you can also ask anything in your own words, and Claude answers using those same queries."
      />
      <Reveal>
        <AssistantChat
          suggestions={suggestions}
          claudeReady={status.claude}
          model={status.model}
          tenantName={tenant?.name ?? "the fleet"}
        />
      </Reveal>
    </div>
  );
}
