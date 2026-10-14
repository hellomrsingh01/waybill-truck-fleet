"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import { Sparkles, ArrowUp, Loader2, ArrowUpRight, Database, Wand2, User } from "lucide-react";
import { Card, Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { ask, type AssistantReply } from "./actions";

type Turn =
  | { role: "you"; text: string }
  | { role: "waybill"; reply: AssistantReply };

export function AssistantChat({
  suggestions,
  claudeReady,
  model,
  tenantName,
}: {
  suggestions: { id: string; prompt: string; blurb: string; group: string }[];
  claudeReady: boolean;
  model: string;
  tenantName: string;
}) {
  const [turns, setTurns] = React.useState<Turn[]>([]);
  const [input, setInput] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const endRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, busy]);

  async function send(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    setInput("");
    setTurns((t) => [...t, { role: "you", text: q }]);
    setBusy(true);
    const reply = await ask(q);
    setBusy(false);
    setTurns((t) => [...t, { role: "waybill", reply }]);
  }

  const groups = [...new Set(suggestions.map((s) => s.group))];
  const started = turns.length > 0;

  return (
    <div className="flex flex-col gap-4">
      {/* conversation */}
      {started ? (
        <div className="flex flex-col gap-3">
          <AnimatePresence initial={false}>
            {turns.map((turn, i) =>
              turn.role === "you" ? (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="flex justify-end"
                >
                  <span className="flex max-w-[80%] items-start gap-2.5 rounded-xl rounded-br-sm bg-brand-600 px-3.5 py-2.5 text-[0.9rem] text-white">
                    {turn.text}
                    <User className="mt-0.5 size-3.5 shrink-0 opacity-70" />
                  </span>
                </motion.div>
              ) : (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <AnswerCard reply={turn.reply} />
                </motion.div>
              ),
            )}
          </AnimatePresence>

          {busy ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Card className="flex items-center gap-2.5 px-5 py-4">
                <Loader2 className="size-4 animate-spin text-brand-500" />
                <span className="text-[0.88rem] text-[var(--text-soft)]">
                  Reading the books…
                </span>
              </Card>
            </motion.div>
          ) : null}
          <div ref={endRef} />
        </div>
      ) : null}

      {/* ask box */}
      <Card className="overflow-hidden">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="flex items-end gap-2 p-3"
        >
          <textarea
            id="assistant-input"
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            placeholder={
              claudeReady
                ? `Ask anything about ${tenantName}…`
                : "Ask about trips, money, fuel, documents…"
            }
            className="max-h-32 min-h-[2.25rem] flex-1 resize-none bg-transparent px-1.5 py-1.5 text-[0.92rem] outline-none placeholder:text-[var(--text-faint)]"
          />
          <button
            type="submit"
            disabled={!input.trim() || busy}
            aria-label="Ask"
            className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-600 text-white transition-colors hover:bg-brand-700 disabled:opacity-40"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
          </button>
        </form>
        <div className="flex flex-wrap items-center gap-2 border-t bg-[var(--surface-sunk)] px-4 py-2">
          {claudeReady ? (
            <>
              <Badge tone="brand" dot>
                {model}
              </Badge>
              <span className="text-[0.78rem] text-[var(--text-soft)]">
                Read-only, scoped to your company and your role by the database.
              </span>
            </>
          ) : (
            <>
              <Badge tone="neutral">Built-in questions</Badge>
              <span className="text-[0.78rem] text-[var(--text-soft)]">
                Free-text questions need <code className="font-mono">ANTHROPIC_API_KEY</code> in{" "}
                <code className="font-mono">.env.local</code>. Everything below works without it.
              </span>
            </>
          )}
        </div>
      </Card>

      {/* suggestions */}
      <div className="flex flex-col gap-3">
        {groups.map((g) => (
          <div key={g}>
            <p className="eyebrow mb-2">{g}</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {suggestions
                .filter((s) => s.group === g)
                .map((s) => (
                  <button
                    key={s.id}
                    onClick={() => send(s.prompt)}
                    disabled={busy}
                    className={cn(
                      "group flex flex-col items-start gap-0.5 rounded-[--radius-card] border bg-[var(--surface)] px-3.5 py-2.5 text-left transition-colors",
                      "hover:border-brand-400 hover:bg-[var(--surface-sunk)] disabled:opacity-50",
                    )}
                  >
                    <span className="text-[0.88rem] font-medium">{s.prompt}</span>
                    <span className="text-[0.76rem] text-[var(--text-faint)]">{s.blurb}</span>
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AnswerCard({ reply }: { reply: AssistantReply }) {
  const { answer, via } = reply;
  return (
    <Card className="overflow-hidden">
      <div className="flex items-start gap-3 px-5 py-4">
        <span
          className={cn(
            "mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg",
            via === "claude" ? "bg-brand-600 text-white" : "bg-[var(--surface-sunk)] text-[var(--text-soft)]",
          )}
        >
          {via === "claude" ? <Sparkles className="size-3.5" /> : <Database className="size-3.5" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[1.08rem] font-semibold leading-snug">
            {answer.headline}
          </p>
          {answer.detail ? (
            <p className="mt-1.5 max-w-[62ch] text-[0.88rem] leading-relaxed text-[var(--text-soft)]">
              {answer.detail}
            </p>
          ) : null}

          {answer.figures?.length ? (
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
              {answer.figures.map((f) => (
                <span key={f.label}>
                  <span className="eyebrow block">{f.label}</span>
                  <span className="block font-display text-[1.15rem] font-bold leading-tight tnum">
                    {f.value}
                  </span>
                  {f.hint ? (
                    <span className="block text-[0.72rem] text-[var(--text-faint)]">{f.hint}</span>
                  ) : null}
                </span>
              ))}
            </div>
          ) : null}
        </div>
        {via === "builtin" ? (
          <Badge tone="neutral">Direct query</Badge>
        ) : via === "claude" ? (
          <Badge tone="brand">
            <Wand2 className="size-3" /> Claude
          </Badge>
        ) : null}
      </div>

      {answer.table?.rows.length ? (
        <div className="overflow-x-auto border-t">
          <table className="w-full min-w-[520px] text-[0.84rem]">
            <thead>
              <tr>
                {answer.table.columns.map((c) => (
                  <th
                    key={c}
                    className="eyebrow border-b bg-[var(--surface-sunk)] px-4 py-2 text-left font-semibold"
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {answer.table.rows.map((r, i) => (
                <tr key={i} className="transition-colors hover:bg-[var(--surface-sunk)]">
                  {answer.table!.columns.map((c) => (
                    <td key={c} className="border-b px-4 py-2 tnum">
                      {r[c] ?? "—"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {answer.href ? (
        <div className="border-t px-5 py-2.5">
          <Link
            href={answer.href.url}
            className="inline-flex items-center gap-1 text-[0.82rem] font-medium text-brand-600 hover:underline dark:text-brand-300"
          >
            {answer.href.label} <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      ) : null}
    </Card>
  );
}
