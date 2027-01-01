import { describeProvider, prose } from "@/lib/ai";
import { GEMINI_MODELS } from "@/lib/gemini";
import { credentialFrom, deploymentOptions, withVisitor } from "@/lib/visitor";
import { credentialNote } from "@/lib/byok";
import { storageMode } from "@/lib/store";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Settings, as the server sees them.
 *
 * Two jobs:
 *   GET  — what is in play right now, and whose it is. This is the fact the
 *          Connectors card never had: "gemini-3.8-flash" is either the
 *          operator's key or a key the visitor pasted, and those are very
 *          different situations for the person reading the screen.
 *   POST — try a key for real. Verifying a pasted key by using it is the only
 *          honest test; a shape check proves the paste, not the key.
 *
 * Nothing here stores or logs a key. The POST uses the key for one call and
 * returns only whether it worked.
 */
export async function GET(request: Request) {
  const { credential, error } = credentialFrom(request);
  return withVisitor(credential, async () => {
    const provider = describeProvider();
    return Response.json({
      ...provider,
      // The connectors cards read these facts off this response. Storage is
      // what the server reached, as health reports it.
      storage: await storageMode(),
      source: credential?.deployment
        ? "this deployment"
        : credential
          ? "your key"
          : provider.ai === "configured"
            ? "this deployment"
            : "none",
      // Which of the deployment's own providers a visitor can choose. Facts only.
      deployments: deploymentOptions(),
      ...(error ? { note: error } : {}),
      ...(credential && !credential.deployment ? { note: credentialNote(credential.provider) } : {}),
    });
  });
}

export async function POST(request: Request) {
  const { credential, error } = credentialFrom(request);
  if (error) return Response.json({ ok: false, reason: error }, { status: 400 });
  if (!credential) {
    return Response.json({ ok: false, reason: "No key in the request." }, { status: 400 });
  }

  const started = Date.now();

  return withVisitor(credential, async () => {
    try {
      // One real call, whichever provider the key turned out to be: the same
      // `prose` pass the app itself makes, so "the key works" means the key
      // works here. The token budget stays generous — a reasoning model can
      // spend a 16-token budget entirely on thinking and reply with nothing.
      const { text, model } = await prose({
        system: "Answer with one word.",
        turns: [{ role: "user", content: "Say OK." }],
        maxTokens: 256,
      });
      const ms = Date.now() - started;
      if (!text.trim()) {
        return Response.json({
          ok: false,
          provider: credential.provider,
          model,
          ms,
          reason: "The key was accepted, but the model replied with nothing.",
        });
      }
      return Response.json({
        ok: true,
        provider: credential.provider,
        model,
        ms,
        note:
          credential.provider === "gemini" && model !== GEMINI_MODELS[0]
            ? `This key answered from ${model}. ${GEMINI_MODELS[0]} was unavailable — likely out of quota on a free-tier key.`
            : null,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return Response.json({
        ok: false,
        provider: credential.provider,
        ms: Date.now() - started,
        // Providers say what is wrong in their own words; for anything the
        // explainer below does not recognise, those words are kept.
        reason: explain(message),
      });
    }
  });
}

/** Turn a provider error into a sentence a person can act on. */
function explain(message: string): string {
  if (/quota|rate.?limit|429|resource.?exhausted/i.test(message)) {
    const retry = message.match(/retry in ([^.]+)\./i);
    return `The key works, but it is out of quota${retry ? ` — retry in ${retry[1].trim()}` : ""}.`;
  }
  if (/401|403|api.?key|unauthor|permission|invalid/i.test(message)) {
    return "The key was rejected. Check it was copied whole, and that it has not been revoked.";
  }
  if (/not found|does not exist|unsupported/i.test(message)) {
    return "The provider does not recognise the model this app asks for on this key.";
  }
  return message.replace(/\s+/g, " ").slice(0, 220);
}
