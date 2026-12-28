/**
 * Which thing did the person just ask for?
 *
 * The composer used to guess with a regex: under 400 characters ending in a
 * question mark, or starting with what/why/how. That is wrong in both
 * directions, and wrong in a way the person cannot see — type "should we hire a
 * third rider?" and get a report instead of an answer; paste a short plan in the
 * imperative and get a chat reply instead of an analysis.
 *
 * So the routing decision moves to the model, prompted with the shapes the
 * workspace already knows: a plan is a statement of intent about the world
 * ("we will…", a number, a date, a market), and a question is a request for
 * something known or already in the workspace. The classifier returns a label and
 * nothing else.
 *
 * The regex survives as `guessIntent`, used in exactly two places: as the
 * fallback when there is no key (demo mode) or the classifier call fails, and in
 * tests. It is a safety net, not the router.
 *
 * One part of the decision is not the model's at all, and never was safe to
 * leave to a guess: anything shorter than the shortest acceptable plan
 * (`PLAN_MIN_LENGTH`, the same bound `/api/analyze` enforces) cannot be
 * appraised, so routing it to "plan" only earns the person an error turn for
 * saying hello. Short messages are conversation — "question" — unless they
 * are plainly instructions to act. `shortcutIntent` says so deterministically,
 * and both the fallback and the route apply it before anything else.
 *
 * A third destination joined the first two: "act" — carry something out in
 * the person's connected apps (the harness in lib/agent.ts). It is still one
 * box and still the model's call: no Act button, no mode switch. The panel
 * the act destination runs in is part of the workspace, not a route.
 */

export type Intent = "plan" | "question" | "act";

/** One line, so the classifier cannot wander off into an explanation. */
export const INTENT_PROMPT = `You label a single message sent to a plan-analysis tool. Answer with exactly one word.

- "plan" — the message states an intention, a decision, a strategy, or a course of action. It asserts things about the world that could be wrong: a number, a date, a market, a cost, a customer, a capability. A plan must assert something checkable or describe a course of action with substance; merely naming a topic is not a plan.
- "question" — the message wants an answer or a conversation, not an appraisal: it asks for information about a report already in the workspace, about a concept, or about what to do next. Greetings and small talk ("hi", "thanks", "how are you") are questions. So are short fragments and topic phrases that assert nothing — "building an agent harness", "ideas for pricing" — where the person is opening a conversation or naming a topic to talk about.
- "act" — the message asks for something to be done or fetched now in the person's connected apps or outside services: send, post, create, update, delete, schedule, or check their mail, calendar, messages or documents. The outcome is an action or a retrieval in another app — not an analysis, not an answer from this workspace.

A message that asks a question about a plan it also describes is a "question". A request to carry the plan out ("send this to #general", "make a ticket for it") is "act".
Do not explain. Output only plan, question, or act.`;

/** Trim to the shape the classifier needs; the whole plan is wasteful and slow. */
export function intentSample(text: string, limit = 600): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= limit ? clean : `${clean.slice(0, limit)}…`;
}

/**
 * The shortest message `/api/analyze` will appraise. One bound, two users:
 * the analyze route refuses below it, and the router below treats below it
 * as conversation rather than sending it there to be refused.
 */
export const PLAN_MIN_LENGTH = 40;

/**
 * Imperatives aimed at other apps. Deliberately narrow: this is the rule
 * layer, and a plan that opens with "Send our riders…" deserves the
 * classifier, not this net. A polite opener ("please send…", "can you
 * check…") does not stop an instruction being one.
 */
const ACT_START =
  /^(?:please\s+|can you\s+|could you\s+)?(send|post|create|add|delete|remove|update|schedule|book|email|message|remind|fetch|check|list|connect)\b\s*(.*)$/i;

/**
 * Trailing filler that is not an object: "check again" asks for nothing in
 * particular to be checked. A bare verb plus filler is a follow-up, not an
 * instruction — "connect Slack" names something to connect, "check again"
 * does not name anything to check.
 */
const TRAILING_FILLER = /(?:^|\s)(?:again|please|now)\s*$/i;

/** How a conversation opens. Short ones only: a long message that begins
 *  "Hi team," goes on to say something, and that something decides. */
const GREETING_START = /^(hi|hy|hiya|hello|hey|good morning|good afternoon|good evening|thanks|thank you|ok|okay|yes|no|yo)\b/i;

/**
 * The part of routing that needs no model.
 *
 * Act commands are acts at any length — "connect Slack" is twelve words of
 * pure instruction. Everything else under `PLAN_MIN_LENGTH` is a question:
 * the plan route would refuse it, and an answer (or a short conversation) is
 * strictly better than an error turn for saying hello. Longer messages
 * return null and the classifier decides.
 */
export function shortcutIntent(text: string): Intent | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const actMatch = ACT_START.exec(trimmed);
  if (actMatch) {
    const rest = (actMatch[2] ?? "").trim().replace(TRAILING_FILLER, "").trim();
    if (rest) return "act";
    // A bare verb with only filler after it ("check again") falls through:
    // under PLAN_MIN_LENGTH it is conversation, and over it the classifier
    // gets the final word.
  }
  if (trimmed.length < PLAN_MIN_LENGTH) return "question";
  return null;
}

/**
 * The fallback, kept deliberately simple.
 *
 * Long messages are plans: a question that takes 600 characters to ask is,
 * in practice, a plan with a question mark at the end. Short ones are
 * conversation or acts by `shortcutIntent`; the rest are read for
 * interrogative shape.
 */
export function guessIntent(text: string): Intent {
  const trimmed = text.trim();
  if (trimmed.length >= 400) return "plan";
  const shortcut = shortcutIntent(trimmed);
  if (shortcut) return shortcut;
  if (trimmed.length < 120 && GREETING_START.test(trimmed)) return "question";
  if (/\?\s*$/.test(trimmed)) return "question";
  if (/^(what|why|how|which|should|is|are|can|could|do|does|who|when|where)\b/i.test(trimmed)) {
    return "question";
  }
  return "plan";
}

/** Parse whatever the model said into a label, defaulting rather than throwing. */
export function readIntent(answer: string, fallback: Intent): Intent {
  const word = answer.trim().toLowerCase().replace(/[^a-z]/g, "");
  if (word.startsWith("question")) return "question";
  if (word.startsWith("act")) return "act";
  if (word.startsWith("plan")) return "plan";
  return fallback;
}

/** What the composer shows. Both actions go through the same box. */
export const INTENT_LABEL: Record<Intent, string> = {
  plan: "Analysing a plan",
  question: "Answering from your workspace",
  act: "Acting in your connected apps",
};
