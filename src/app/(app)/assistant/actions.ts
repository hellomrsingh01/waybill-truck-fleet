"use server";

import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { INTENTS, matchIntent } from "@/lib/assistant/intents";
import type { Answer } from "@/lib/assistant/queries";
import { isoDate } from "@/lib/format";

export type AssistantReply = {
  answer: Answer;
  /** How the question was answered, so the page can be honest about it. */
  via: "builtin" | "claude" | "unavailable";
  usedTools?: string[];
};

const MODEL = "claude-opus-5";

/* --------------------------------------------------------------------------
   Claude gets the same queries the built-in questions use, exposed as tools.
   It has no ability to write, and no ability to reach another tenant: every
   tool runs through the ordinary Supabase client under row level security, as
   the signed-in user.
   -------------------------------------------------------------------------- */
const TOOLS: Anthropic.Tool[] = INTENTS.map((i) => ({
  name: i.id,
  description: `${i.blurb}. Answers questions like "${i.prompt}".`,
  input_schema: { type: "object", properties: {}, additionalProperties: false },
}));

function renderForModel(a: Answer): string {
  const parts = [a.headline];
  if (a.detail) parts.push(a.detail);
  if (a.figures?.length) {
    parts.push(a.figures.map((f) => `${f.label}: ${f.value}`).join(" · "));
  }
  if (a.table) {
    parts.push(
      [a.table.columns.join(" | "), ...a.table.rows.slice(0, 20).map((r) =>
        a.table!.columns.map((c) => String(r[c] ?? "")).join(" | "),
      )].join("\n"),
    );
  }
  return parts.join("\n\n");
}

export async function ask(question: string): Promise<AssistantReply> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      via: "unavailable",
      answer: { headline: "You are not signed in." },
    };
  }

  // 1. The repeated questions answer themselves, instantly and for nothing.
  const intent = matchIntent(question);
  if (intent) {
    return { via: "builtin", answer: await intent.run(), usedTools: [intent.id] };
  }

  // 2. Anything else needs Claude. Without a key, say so plainly rather than
  //    pretending the question was understood.
  if (!process.env.ANTHROPIC_API_KEY) {
    return {
      via: "unavailable",
      answer: {
        headline: "That one needs Claude, and no API key is configured.",
        detail:
          "The questions below run as ordinary database queries and work without any key. To ask anything else in your own words, put ANTHROPIC_API_KEY in .env.local and restart the dev server — Claude is then given read-only access to exactly the same queries, under the same row level security as your login.",
      },
    };
  }

  try {
    const client = new Anthropic();
    const [{ data: profile }, { data: tenant }] = await Promise.all([
      supabase.from("profiles").select("full_name, role").eq("id", user.id).single(),
      supabase.from("tenants").select("name, base_currency").single(),
    ]);

    const system = [
      `You are the assistant inside Waybill, freight operations software used by ${tenant?.name ?? "a haulage company"}.`,
      `You are speaking to ${profile?.full_name ?? "a user"}, whose role is ${profile?.role ?? "unknown"}. Today is ${isoDate()}. Amounts are in ${tenant?.base_currency ?? "AED"}.`,
      "",
      "Answer questions about this fleet by calling the tools. Never invent a figure: if no tool returns it, say plainly that you cannot see it rather than estimating.",
      "You have read-only access, scoped by the database to this user's own company and role. If a tool returns nothing, that is the honest answer.",
      "",
      "Write for a fleet owner, not an analyst. Lead with the number that answers the question, then at most two sentences of what it means. No preamble, no bullet lists unless comparing items, no restating the question.",
    ].join("\n");

    const messages: Anthropic.MessageParam[] = [{ role: "user", content: question }];
    const usedTools: string[] = [];
    let lastAnswer: Answer | null = null;

    // Manual tool loop — bounded, because an assistant that can only read
    // should never need many turns to answer.
    for (let turn = 0; turn < 5; turn++) {
      const response = await client.messages.create({
        model: MODEL,
        max_tokens: 4096,
        thinking: { type: "adaptive" },
        output_config: { effort: "low" },
        system,
        tools: TOOLS,
        messages,
      });

      if (response.stop_reason === "refusal") {
        return {
          via: "claude",
          answer: { headline: "Claude declined to answer that one." },
        };
      }

      const toolUses = response.content.filter(
        (b): b is Anthropic.ToolUseBlock => b.type === "tool_use",
      );

      if (!toolUses.length) {
        const text = response.content
          .filter((b): b is Anthropic.TextBlock => b.type === "text")
          .map((b) => b.text)
          .join("\n")
          .trim();

        return {
          via: "claude",
          usedTools,
          answer: {
            headline: text || "I could not find an answer to that.",
            // keep whatever table the last tool produced, so the figures are visible
            table: lastAnswer?.table,
            figures: lastAnswer?.figures,
            href: lastAnswer?.href,
          },
        };
      }

      messages.push({ role: "assistant", content: response.content });

      const results: Anthropic.ToolResultBlockParam[] = [];
      for (const call of toolUses) {
        const intent = INTENTS.find((i) => i.id === call.name);
        if (!intent) {
          results.push({
            type: "tool_result",
            tool_use_id: call.id,
            is_error: true,
            content: `No such tool: ${call.name}`,
          });
          continue;
        }
        try {
          const answer = await intent.run();
          lastAnswer = answer;
          usedTools.push(intent.id);
          results.push({
            type: "tool_result",
            tool_use_id: call.id,
            content: renderForModel(answer),
          });
        } catch (e) {
          results.push({
            type: "tool_result",
            tool_use_id: call.id,
            is_error: true,
            content: e instanceof Error ? e.message : "Query failed",
          });
        }
      }
      // All results for one assistant turn go back in a single user message.
      messages.push({ role: "user", content: results });
    }

    return {
      via: "claude",
      usedTools,
      answer: {
        headline: "I looked but could not settle on an answer.",
        detail: "Try one of the questions below, which run directly against the data.",
      },
    };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) {
      return {
        via: "unavailable",
        answer: {
          headline: "The configured Anthropic API key was rejected.",
          detail: "Check ANTHROPIC_API_KEY in .env.local. The questions below still work without it.",
        },
      };
    }
    if (e instanceof Anthropic.RateLimitError) {
      return {
        via: "unavailable",
        answer: { headline: "Rate limited by the API — try again in a moment." },
      };
    }
    return {
      via: "unavailable",
      answer: {
        headline: "Something went wrong reaching Claude.",
        detail: e instanceof Error ? e.message : undefined,
      },
    };
  }
}

/** Whether free-text questions are available, so the page can say so up front. */
export async function assistantStatus(): Promise<{ claude: boolean; model: string }> {
  return { claude: Boolean(process.env.ANTHROPIC_API_KEY), model: MODEL };
}
