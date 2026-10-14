import "server-only";
import * as Q from "./queries";
import type { Answer } from "./queries";

/* --------------------------------------------------------------------------
   The questions an owner actually repeats.

   These run as ordinary database queries — exact, instant, and free. They are
   also the tools Claude is given, so an open-ended question and a canned one
   return the same numbers rather than two versions of the truth.
   -------------------------------------------------------------------------- */

export type Intent = {
  id: string;
  prompt: string;
  blurb: string;
  group: "Operations" | "Money" | "Governance";
  match: RegExp;
  run: () => Promise<Answer>;
};

export const INTENTS: Intent[] = [
  {
    id: "live_trips",
    prompt: "What's on the road right now?",
    blurb: "Live trips and who is driving them",
    group: "Operations",
    match: /\b(on the road|live|running now|current trips?|where are|in transit|active trips?)\b/i,
    run: Q.liveTrips,
  },
  {
    id: "route_profit",
    prompt: "Which routes actually make money?",
    blurb: "Lanes ranked by contribution, not revenue",
    group: "Operations",
    match: /\b(routes?|lanes?|corridors?)\b.*\b(profit|money|margin|best|worst)\b|\bwhich routes?\b/i,
    run: Q.routeProfitability,
  },
  {
    id: "worst_vehicle",
    prompt: "Which truck is costing me money?",
    blurb: "Vehicle contribution and cost per kilometre",
    group: "Operations",
    match: /\b(truck|vehicle|lorry)\b.*\b(worst|costing|losing|money|sell|expensive|cost per)\b|\bwhich truck\b/i,
    run: Q.worstVehicles,
  },
  {
    id: "fuel",
    prompt: "Is any fuel going missing?",
    blurb: "Fills outside each truck's own baseline",
    group: "Operations",
    match: /\b(fuel|diesel|siphon|litres?|consumption|theft|missing)\b/i,
    run: Q.fuelAnomalies,
  },
  {
    id: "month",
    prompt: "How is this month going?",
    blurb: "Income, costs and net profit to date",
    group: "Money",
    match: /\b(this month|month (so far|going)|how are we doing|profit|p ?& ?l|performance)\b/i,
    run: Q.monthSoFar,
  },
  {
    id: "owed_to_us",
    prompt: "Who owes us money?",
    blurb: "Receivables and what is overdue",
    group: "Money",
    match: /\b(owe(s|d)? (us|me)|receivabl|outstanding|unpaid|chase|debtors?|customers? owe)\b/i,
    run: Q.owedToUs,
  },
  {
    id: "we_owe",
    prompt: "What do we owe suppliers?",
    blurb: "Payables by supplier",
    group: "Money",
    match: /\b(we owe|payabl|suppliers? owed|creditors?|bills? (due|outstanding))\b/i,
    run: Q.weOwe,
  },
  {
    id: "detention",
    prompt: "How much waiting time have we billed?",
    blurb: "Detention recovered from arrival stamps",
    group: "Money",
    match: /\b(detention|waiting|standing|demurrage)\b/i,
    run: Q.detentionRecovered,
  },
  {
    id: "documents",
    prompt: "What paperwork is about to expire?",
    blurb: "Visas, licences, registration and insurance",
    group: "Governance",
    match: /\b(document|visa|licence|license|permit|insurance|expir|paperwork|registration)\b/i,
    run: Q.expiringDocuments,
  },
  {
    id: "unreceipted",
    prompt: "What cash has no receipt?",
    blurb: "Spend above the threshold with nothing attached",
    group: "Governance",
    match: /\b(receipt|unreceipted|cash spend|no proof|missing receipt)\b/i,
    run: Q.unreceiptedSpend,
  },
  {
    id: "partners",
    prompt: "Where do the partners stand?",
    blurb: "Capital, drawings and profit share",
    group: "Governance",
    match: /\b(partner|ravi|satnam|drawings?|capital|split|share of profit)\b/i,
    run: Q.partnerPosition,
  },
];

/** Cheap keyword routing. Deliberately conservative — if nothing matches
 *  confidently the question goes to Claude rather than guessing. */
export function matchIntent(question: string): Intent | null {
  const q = question.trim();
  if (!q) return null;
  const exact = INTENTS.find((i) => i.prompt.toLowerCase() === q.toLowerCase());
  if (exact) return exact;
  return INTENTS.find((i) => i.match.test(q)) ?? null;
}
