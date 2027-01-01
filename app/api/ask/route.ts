import { hasApiKey, prose, provider, providerName } from "@/lib/ai";
import { generateImage } from "@/lib/gemini";
import { parseChatImages, wantsImage } from "@/lib/images";
import { parseChatDocuments } from "@/lib/documents";
import { credentialFrom, withVisitor } from "@/lib/visitor";
import { thinkingFor } from "@/lib/effort";
import type { Analysis } from "@/lib/schema";
import { splitBasis } from "@/lib/ask-basis";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Ask anything. Questions about the reports in the workspace are answered from
 * those reports; any other question is answered from general knowledge.
 *
 * This route is read-only on purpose: it is handed a summary of reports and can
 * only answer in text (prose, lists or code). It cannot add a claim, change a score or mark a test —
 * the pipeline is the only thing that may create claims, because every claim
 * has to arrive with a quote, a score and a test. A research answer is not
 * evidence, and the interface says so next to anything this returns: each
 * answer carries a basis, "workspace" or "general", that the model declares on
 * its first line and the page labels.
 */

type Turn = { role: "user" | "assistant"; content: string };

type Body = {
  question?: string;
  /** Pictures attached to the question, already shrunk by the browser. */
  images?: unknown;
  /** PDFs attached to the question, as files. Their text is already in the question. */
  documents?: unknown;
  /** quick | think | deep — the composer's chosen level. */
  effort?: string;
  history?: Turn[];
  context?: {
    title?: string;
    summary?: string;
    claims?: (Pick<
      Analysis["claims"][number],
      "ref" | "claim" | "status" | "impact" | "confidence" | "priority" | "category" | "source" | "reasoning"
    > & { outcome?: string; testStop?: string })[];
    notes?: string[];
  };
};

const SYSTEM = `You are the assistant inside Load-Bearing, a tool that finds the assumptions a plan depends on. Your job is research: finding out what is true about a plan, a claim or a topic, what evidence would settle it, and what test would check it. Answer research questions fully. Greetings and small talk get a short, friendly reply. For anything outside research, such as writing code, writing long documents or other unrelated tasks, say in one sentence that you focus on research, and offer the nearest research question you can help with. Talk to the person naturally.

The user's workspace may include reports: claims, their scores and statuses, and any test results the user recorded. It is reference material only. Bring it in only when the question is about those reports or claims. Never mention the workspace, or that it is empty, unless the person asks about it.

Rules, in order:
- Your first line must be exactly "BASIS: workspace" or "BASIS: general".
  Use "BASIS: workspace" only when the answer draws on the reports or claims in this workspace.
  Use "BASIS: general" for everything else, including greetings, small talk and general questions, and answer from your own knowledge.
- When a question is about the workspace and the reports do not contain the answer, say what is missing. Never invent a claim, a claim ref, a number, a report or a test result about this workspace.
- For "BASIS: general", say plainly when a fact is uncertain or may be out of date. Do not present general knowledge as checked or verified: you did not search anything, and the interface labels the answer as unchecked.
- Never describe something as "verified" or "sourced". If the user wants evidence about a plan's claims, tell them to run a claim's test, which is where evidence comes from.
- When you used web search for an answer, name the source (site or page title) next to the fact it backs, so the person can open it.
- Answer the question fully and clearly. Be concise when the question is simple; go into detail when it needs it. Use short headings, lists, or code blocks where they help. Do not pad, and do not restate the question.
- For code, give working code in a fenced block with the language named, and say briefly what it does and any assumption it makes.
- When you refer to a claim, name its ref (e.g. C3) so the user can find it.
- If the person asks what to do next about a plan, prefer the untested load-bearing claims.
- When pictures or PDFs are attached to the question, look at them and answer about what they contain.`;


/** Demo mode has no model, so it answers from the data it was given, honestly. */
function demoAnswer(body: Body): string {
  // Small talk gets a small answer, even with no model behind it: a canned
  // "there is no report in this workspace yet" for "hi" is the demo arguing
  // with the person instead of greeting them.
  const opening = (body.question ?? "").trim();
  if (
    opening.length < 120 &&
    /^(hi|hy|hiya|hello|hey|good morning|good afternoon|good evening|thanks|thank you|ok|okay)\b/i.test(opening)
  ) {
    return "Hi! Paste a plan and I will test the assumptions it rests on — or ask me a question about a report in this workspace. Demo mode: no model key is configured, so I am answering from the workspace data rather than reasoning about it.";
  }

  const claims = body.context?.claims ?? [];
  if (claims.length === 0) {
    return "There is no report in this workspace yet, so there is nothing to reason about. Paste a plan in the composer and I will extract the claims it rests on — then you can ask me about them.";
  }

  const untested = claims.filter((c) => !c.outcome);
  const loadBearing = untested.filter((c) => c.priority >= 8);
  const broken = claims.filter((c) => c.outcome === "broken");
  const question = (body.question ?? "").toLowerCase();

  if (/next|what should|priorit|start where/.test(question)) {
    if (loadBearing.length) {
      return `Start with ${loadBearing[0].ref} (${loadBearing[0].claim}) — it carries the most weight and nothing has been run against it yet. ${
        loadBearing[0].testStop ? `Your own stop condition: “${loadBearing[0].testStop}”.` : ""
      }${loadBearing.length > 1 ? ` ${loadBearing.length - 1} other load-bearing ${loadBearing.length - 1 === 1 ? "claim is" : "claims are"} also unchecked.` : ""}`;
    }
    return untested.length
      ? `Nothing load-bearing is untested. The highest-ranked open question is ${untested[0].ref} — ${untested[0].claim}`
      : "Every claim has a recorded result, so there is nothing left to test. Re-run the plan if you have changed it.";
  }

  if (broken.length) {
    return `${broken.length} ${broken.length === 1 ? "claim has" : "claims have"} broken — starting with ${broken[0].ref}: ${broken[0].claim}. Whatever depends on it needs rethinking before you spend more.`;
  }

  return `This workspace holds ${claims.length} ${claims.length === 1 ? "claim" : "claims"}, ${claims.length - untested.length} of them tested and ${loadBearing.length} load-bearing ones still unchecked. Demo mode: no model key is configured, so I am answering from the report data rather than reasoning about it.`;
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const question = (body.question ?? "").trim();
  if (!question) return Response.json({ error: "Ask something." }, { status: 400 });
  if (question.length > 2000) {
    return Response.json({ error: "That question is long. Keep it under 2,000 characters." }, { status: 413 });
  }

  // A malformed key is a sentence, not a silent fall back to the deployment's.
  const { credential, error: credentialError } = credentialFrom(request);
  if (credentialError) return Response.json({ error: credentialError }, { status: 400 });

  if (!hasApiKey() && !credential) {
    return Response.json({ answer: demoAnswer(body), mode: "demo", basis: "workspace" });
  }

  const images = parseChatImages(body.images);
  if (images === null) {
    return Response.json({ error: "Those pictures could not be read. Attach up to four images." }, { status: 400 });
  }
  const documents = parseChatDocuments(body.documents);
  if (documents === null) {
    return Response.json({ error: "Those PDFs could not be read. Attach up to two, each under 2.5 MB." }, { status: 400 });
  }

  // A request for a picture goes to the image model. Only Gemini makes pictures;
  // the other providers say so rather than inventing one.
  if (wantsImage(question)) {
    try {
      const made = await withVisitor(credential, async () =>
        provider() === "gemini" ? generateImage({ prompt: question, images }) : null
      );
      if (!made) {
        return Response.json({
          answer: "Making pictures runs on Gemini. Choose Gemini in Settings, then ask again.",
          mode: "live",
          basis: "general",
        });
      }
      return Response.json({
        answer: made.text || "Here is the picture.",
        mode: "live",
        basis: "general",
        images: [made.image],
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/rate|429|529|overloaded/i.test(message)) {
        return Response.json({ error: "The model is rate-limiting right now. Wait a minute." }, { status: 429 });
      }
      return Response.json({ error: "Making the picture failed. The reports are untouched." }, { status: 502 });
    }
  }

  const context = body.context ?? {};
  const claims = (context.claims ?? [])
    .map(
      (c) =>
        `- ${c.ref} [${c.priority}/10, ${c.status}${c.outcome ? `, tested: ${c.outcome}` : ", untested"}] ${c.claim}\n  why it scored that way: ${c.reasoning}${c.testStop ? `\n  stop condition: ${c.testStop}` : ""}`
    )
    .join("\n");

  const workspace = `Report: ${context.title ?? "untitled"}
Summary: ${context.summary ?? "none"}
Claims:
${claims || "(none)"}
${context.notes?.length ? `\nPipeline notes:\n${context.notes.map((n) => `- ${n}`).join("\n")}` : ""}`;

  const history = (body.history ?? []).slice(-8).map((t) => ({
    role: t.role,
    content: t.content.slice(0, 4000),
  }));

  try {
    // Search where the provider can: a model whose training ended last year
      // should not have to answer this month's questions from memory alone.
      // The reply says whether anything was searched, and the UI labels the
      // difference — searched is fresher, not verified.
    const { text: raw, searched, sources } = await withVisitor(credential, () => prose({
      system: SYSTEM,
      maxTokens: 2048,
      search: true,
      images,
      documents,
      thinkingLevel: thinkingFor(body.effort),
      turns: [
        { role: "user", content: `For reference, here are the reports in this workspace. Use them only if my question is about them.\n\n${workspace}` },
        { role: "assistant", content: "Noted. I will use the reports only when a question is about them." },
        ...history,
        { role: "user", content: question },
      ],
    }));

    const { text, basis } = splitBasis(raw);
    return Response.json({
      answer: text || "The model returned nothing. Ask again.",
      mode: "live",
      basis,
      searched: searched === true,
      // The pages search actually returned, when it returned any — the
      // thread renders them as citation chips under the answer.
      ...(sources && sources.length > 0 ? { sources } : {}),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/rate|429|529|overloaded/i.test(message)) {
      return Response.json({ error: "The model is rate-limiting right now. Wait a minute." }, { status: 429 });
    }
    if (/api[_ ]?key|authentication|401/i.test(message)) {
      return Response.json({ error: `The ${providerName()} key was rejected.` }, { status: 401 });
    }
    // Keep the upstream status so a provider outage is not reported as a bug in the plan.
    const upstream = /answered (\d{3})/.exec(message);
    if (upstream) {
      console.error("[ask] model endpoint error:", message.slice(0, 300));
      return Response.json(
        { error: `The model provider is unavailable (HTTP ${upstream[1]}). Try again in a minute, or pick another model.` },
        { status: 502 }
      );
    }
    console.error("[ask] research failed:", message.slice(0, 300));
    return Response.json({ error: "Research failed. The reports are untouched." }, { status: 502 });
  }
}
