import { hasApiKey, prose } from "@/lib/ai";
import { credentialFrom, withVisitor } from "@/lib/visitor";
import { guessIntent, intentSample, readIntent, INTENT_PROMPT, shortcutIntent } from "@/lib/intent";

export const runtime = "nodejs";
export const maxDuration = 20;

/**
 * Which path does this message take — plan, question, or act?
 *
 * A separate, tiny route rather than a branch inside `/api/analyze`, because the
 * cost profile is different: this is one short call with 16 output tokens, and it
 * has to happen *before* we decide which of two expensive routes to call.
 *
 * It never fails the send. If there is no key, or the model is unreachable, or it
 * answers with something that is not a label, the caller gets `guessIntent` with
 * `"fallback": true` and the composer keeps working.
 */
export async function POST(request: Request) {
  let body: { text?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send JSON with a text field." }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (text.length < 2) {
    return Response.json({ error: "Nothing to classify." }, { status: 400 });
  }

  // The deterministic layer first: act commands and anything too short to
  // be a plan are decided here, without spending a model call on "hy".
  const shortcut = shortcutIntent(text);
  if (shortcut) return Response.json({ intent: shortcut });

  const fallback = guessIntent(text);

  const { credential, error } = credentialFrom(request);
  if (error) return Response.json({ intent: fallback, fallback: true });

  // Demo mode: no model anywhere, so the rule-based guess is the honest answer.
  if (!hasApiKey() && !credential) {
    return Response.json({ intent: fallback, fallback: true, mode: "demo" });
  }

  try {
    const result = await withVisitor(credential, () =>
      prose({
        system: INTENT_PROMPT,
        turns: [{ role: "user", content: intentSample(text) }],
        // 256, not 16: a reasoning model can spend a 16-token budget entirely
        // on thinking and return nothing, which silently demoted every send
        // to the regex guess. The answer is one word; the budget is for the
        // thinking that precedes it.
        maxTokens: 256,
        // Labelling, not reasoning: no thinking level, and no need for one.
      })
    );

    return Response.json({ intent: readIntent(result.text, fallback), label: result.text.trim() });
  } catch {
    return Response.json({ intent: fallback, fallback: true });
  }
}
