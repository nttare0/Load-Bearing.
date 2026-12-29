import { describeProvider, provider } from "@/lib/ai";
import { generate as generateOpenAI } from "@/lib/openai";
import { geminiKey, generate, generateStructured } from "@/lib/gemini";
import { z } from "zod";
import { storageMode } from "@/lib/store";
import { mirofishEnabled } from "@/lib/mirofish";
import { callerKey, limitHeaders, take } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const maxDuration = 30;

/** A health answer is a live reading, never a page to cache. */
const NO_STORE = { "Cache-Control": "no-store" };

/**
 * `?check=` spends a real model call, so it is budgeted like the other
 * money-spending routes (`lib/ratelimit`): twenty diagnostic runs per caller
 * per hour is far beyond any manual use, and stops a loop from emptying the
 * shared quota one token at a time. The plain reading below stays unlimited —
 * it costs nothing and the app polls it.
 */
const HEALTH_CHECK_LIMIT = 20;

/**
 * Reports capability only — never returns a key or any part of one.
 *
 * The provider and its project are named so a misconfigured key is diagnosable
 * from one request: "gemini · gen-lang-client-…" that fails is a different
 * problem from no key at all.
 *
 * `?check=1` goes one step further and asks the model for a single token. A key
 * that is present is not the same as a key that authenticates — Google has been
 * issuing keys that pass validation and still return 401 — so the difference
 * should be visible without spending a whole analysis to find out.
 *
 */
export async function GET(request: Request) {
  const ai = describeProvider();
  const check = new URL(request.url).searchParams.get("check");

  if (check) {
    const verdict = take(`health-check:${callerKey(request)}`, { limit: HEALTH_CHECK_LIMIT });
    if (!verdict.ok) {
      return Response.json(
        { ok: false, error: `Too many diagnostic checks — retry in ${verdict.retryAfter}s.` },
        { status: 429, headers: { ...limitHeaders(verdict), ...NO_STORE } }
      );
    }
  }

  // `check=schema` exercises the path the five passes actually use: a JSON
  // reply constrained to a Zod schema. A prose ping does not prove that works.
  if (check === "schema" && ai.provider === "gemini") {
    return Response.json(
      {
        ok: true,
        ...ai,
        storage: await storageMode(),
        check: await checkGeminiSchema(),
        time: new Date().toISOString(),
      },
      { headers: NO_STORE }
    );
  }

  if (check && ai.ai === "configured") {
    return Response.json(
      {
        ok: true,
        ...ai,
        storage: await storageMode(),
        check:
          ai.provider === "gemini"
            ? await checkGemini()
            : ai.provider === "openai" || ai.provider === "openai-compatible"
              ? await checkOpenAI()
              : { ran: false, note: "no live check for this provider" },
        time: new Date().toISOString(),
      },
      { headers: NO_STORE }
    );
  }

  return Response.json(
    {
      ok: true,
      ...ai,
      storage: await storageMode(),
      // Skills are named only when they are usable. A tab that always says
      // "not enabled" is a dead end, so the UI hides what this reports as off.
      skills: { mirofish: mirofishEnabled() },
      time: new Date().toISOString(),
    },
    { headers: NO_STORE }
  );
}

async function checkGemini(): Promise<{
  ran: boolean;
  ok: boolean;
  ms: number;
  answeredBy?: string;
  substituted?: { asked: string; answered: string; reason: string };
  error?: string;
}> {
  if (!geminiKey()) return { ran: false, ok: false, ms: 0, error: "no key" };
  if (provider() !== "gemini") return { ran: false, ok: false, ms: 0, error: "gemini is not the active provider" };

  const started = Date.now();
  try {
    const result = await generate({ user: "Reply with the single word: ok", maxTokens: 16, temperature: 0 });
    return {
      ran: true,
      ok: result.text.length > 0,
      ms: Date.now() - started,
      // Which model actually answered. The fallback chain means this can differ
      // from the configured model, and a health check that reports the
      // configured name while a different model answers is not a health check.
      answeredBy: result.model,
      ...(result.substitution ? { substituted: result.substitution } : {}),
      ...(result.text.length ? {} : { error: "the model returned an empty reply" }),
    };
  } catch (error) {
    // The message is Google's own text, which is what makes a 401 or an
    // unsupported-key-type failure actionable.
    const message = error instanceof Error ? error.message : String(error);
    return { ran: true, ok: false, ms: Date.now() - started, error: clean(message) };
  }
}

async function checkGeminiSchema(): Promise<{
  ran: boolean;
  ok: boolean;
  ms: number;
  answeredBy?: string;
  substituted?: { asked: string; answered: string; reason: string };
  text?: string;
  error?: string;
}> {
  const started = Date.now();
  try {
    const result = await generateStructured(
      z.object({ verdict: z.enum(["ok", "not-ok"]), word: z.string() }),
      { user: 'Answer with verdict "ok" and word "ok".', maxTokens: 512, temperature: 0 }
    );
    return {
      ran: true,
      ok: result.data.verdict === "ok",
      ms: Date.now() - started,
      answeredBy: result.model,
      ...(result.substitution ? { substituted: result.substitution } : {}),
      text: JSON.stringify(result.data),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ran: true, ok: false, ms: Date.now() - started, error: clean(message) };
  }
}

async function checkOpenAI(): Promise<{
  ran: boolean;
  ok: boolean;
  ms: number;
  answeredBy?: string;
  substituted?: { asked: string; answered: string; reason: string };
  error?: string;
}> {
  if (provider() !== "openai" && provider() !== "openai-compatible") {
    return { ran: false, ok: false, ms: 0, error: "openai is not the active provider" };
  }

  const started = Date.now();
  try {
    const result = await generateOpenAI({ user: "Reply with the single word: ok", maxTokens: 256, temperature: 0 });
    return {
      ran: true,
      ok: result.text.trim().length > 0,
      ms: Date.now() - started,
      answeredBy: result.model,
      ...(result.substitution ? { substituted: result.substitution } : {}),
      ...(result.text.trim().length ? {} : { error: "the model returned an empty reply" }),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ran: true, ok: false, ms: Date.now() - started, error: clean(message) };
  }
}

/** Google's auth errors can be long and quote the request; keep the verdict. */
function clean(message: string): string {
  const detail = message.match(/"message"\s*:\s*"([^"]{1,200})"/);
  if (detail) return detail[1];
  return message.replace(/\s+/g, " ").slice(0, 200);
}
