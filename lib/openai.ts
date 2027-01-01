import { z } from "zod";
import { visitorCredential } from "./visitor";
import { OPENAI_BASE_URL, OPENAI_DEFAULT_MODEL } from "./byok";
import type { ChatImage } from "./images";

/**
 * OpenAI and OpenAI-compatible chat completions, over plain `fetch`.
 *
 * One wire protocol serves OpenAI itself and the compatible services
 * (OpenRouter, DeepSeek, Groq, xAI, Mistral): POST {base}/chat/completions
 * with a bearer key. That is why there is no `openai` dependency here — the
 * Gemini client already established the pattern, and this is the same shape
 * with a different payload.
 *
 * Configuration resolves the same way everywhere else in the app: the
 * visitor's key first (its provider, base URL and model ride along), then
 * the deployment's `OPENAI_API_KEY` / `OPENAI_BASE_URL` / `OPENAI_MODEL`.
 * A bare OpenAI key needs nothing else — the base URL and model default.
 */

export const OPENAI_MODELS = [OPENAI_DEFAULT_MODEL];

/** The OpenAI-family key in play, or null when neither visitor nor env has one. */
export function openaiCred(): { key: string; baseUrl: string } | null {
  const visitor = visitorCredential();
  if (visitor && (visitor.provider === "openai" || visitor.provider === "openai-compatible")) {
    return { key: visitor.key, baseUrl: (visitor.baseUrl ?? OPENAI_BASE_URL).replace(/\/+$/, "") };
  }
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return null;
  const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || OPENAI_BASE_URL).replace(/\/+$/, "");
  return { key, baseUrl };
}

/** The model this key will be asked for: the visitor's, then the env's, then the default. */
export function openaiModel(): string {
  const visitor = visitorCredential();
  if (visitor?.model && (visitor.provider === "openai" || visitor.provider === "openai-compatible")) {
    return visitor.model;
  }
  return process.env.OPENAI_MODEL?.trim() || OPENAI_DEFAULT_MODEL;
}

export type OpenAiCall = {
  system?: string;
  user?: string;
  turns?: { role: "user" | "assistant" | "system"; content: string }[];
  /** Pictures for the last user message. Sent as image parts on that message. */
  images?: ChatImage[];
  maxTokens?: number;
  temperature?: number;
  /** low | medium | high. Sent as `reasoning_effort` to reasoning models only. */
  thinkingLevel?: string | null;
};

type ContentPart =
  | { type: "image_url"; image_url: { url: string } }
  | { type: "text"; text: string };

export type OpenAiResult = {
  text: string;
  model: string;
  substitution?: { asked: string; answered: string; reason: string };
  inputTokens: number;
  outputTokens: number;
  truncated: boolean;
};

class OpenAiError extends Error {
  status: number;
  code: string | null;
  constructor(message: string, status: number, code: string | null) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Reasoning models (o-series, gpt-5) take `reasoning_effort` and `max_completion_tokens`; the rest take `max_tokens`. */
function isReasoningModel(model: string): boolean {
  return /^(o[1-9]|gpt-5)/i.test(model);
}

function modelCandidates(): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  // OpenAI's own fallback names only mean something on OpenAI. On a compatible
  // endpoint (NVIDIA, OpenRouter, ...) a missing model must fail with the name
  // the visitor configured, not be retried with a name that endpoint never had.
  const fallbacks = isNativeOpenAI() ? [...OPENAI_MODELS, process.env.OPENAI_MODEL?.trim()] : [];
  for (const candidate of [openaiModel(), ...fallbacks]) {
    if (candidate && !seen.has(candidate)) {
      seen.add(candidate);
      out.push(candidate);
    }
  }
  return out;
}

type WireReply = { text: string; finishReason: string | null };

/** One streamed chat-completion call. Throws OpenAiError on a non-2xx reply. */
async function postChat(
  baseUrl: string,
  key: string,
  body: Record<string, unknown>
): Promise<WireReply> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 180_000);
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...body, stream: true }),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timer);
    const message = error instanceof Error ? error.message : String(error);
    throw new OpenAiError(`Could not reach the model endpoint (${message}).`, 0, null);
  }

  if (!response.ok) {
    const raw = await response.text().catch(() => "");
    clearTimeout(timer);
    let message = raw.slice(0, 300);
    let code: string | null = null;
    try {
      const parsed = JSON.parse(raw) as { error?: { message?: string; code?: string | null } };
      if (parsed.error?.message) message = parsed.error.message;
      code = parsed.error?.code ?? null;
    } catch {
      // Not JSON — the raw text is the message.
    }
    throw new OpenAiError(`The model endpoint answered ${response.status}: ${message}`, response.status, code);
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("text/event-stream") || !response.body) {
    // Some compatible proxies ignore `stream` and answer with plain JSON.
    const raw = await response.text().catch(() => "");
    clearTimeout(timer);
    try {
      const parsed = JSON.parse(raw) as {
        choices?: { message?: { content?: string }; finish_reason?: string | null }[];
      };
      const choice = parsed.choices?.[0];
      return { text: choice?.message?.content ?? "", finishReason: choice?.finish_reason ?? null };
    } catch {
      return { text: raw, finishReason: null };
    }
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  let finishReason: string | null = null;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (data === "[DONE]") continue;
        try {
          const chunk = JSON.parse(data) as {
            choices?: { delta?: { content?: string }; finish_reason?: string | null }[];
          };
          const choice = chunk.choices?.[0];
          if (choice?.delta?.content) text += choice.delta.content;
          if (choice?.finish_reason) finishReason = choice.finish_reason;
        } catch {
          // A partial line at a chunk boundary; the rest arrives next read.
        }
      }
    }
  } finally {
    clearTimeout(timer);
    reader.releaseLock();
  }
  return { text, finishReason };
}

function chatBody(opts: OpenAiCall, model: string, schema?: z.ZodType): Record<string, unknown> {
  const reasoning = isReasoningModel(model);
  const messages: { role: string; content: string | ContentPart[] }[] = [];
  if (opts.system) {
    if (opts.turns?.some((t) => t.role === "system")) {
      messages.push(...opts.turns);
    } else {
      messages.push({ role: "system", content: opts.system });
      if (opts.turns) messages.push(...opts.turns);
    }
  } else if (opts.turns) {
    messages.push(...opts.turns);
  }
  if (opts.user) messages.push({ role: "user", content: opts.user });

  // The pictures go on the last user message: the question they are about.
  if (opts.images?.length) {
    const last = messages.map((m) => m.role).lastIndexOf("user");
    if (last >= 0) {
      const text = String(messages[last].content);
      messages[last] = {
        role: "user",
        content: [
          ...opts.images.map((image) => ({
            type: "image_url" as const,
            image_url: { url: `data:${image.mime};base64,${image.data}` },
          })),
          { type: "text" as const, text },
        ],
      };
    }
  }

  const body: Record<string, unknown> = {
    model,
    messages,
    ...(reasoning
      ? { max_completion_tokens: opts.maxTokens ?? 4096 }
      : { max_tokens: opts.maxTokens ?? 4096 }),
  };
  if (!reasoning && opts.temperature !== undefined) body.temperature = opts.temperature;
  if (reasoning && opts.thinkingLevel) body.reasoning_effort = opts.thinkingLevel;
  if (schema) {
    body.response_format = {
      type: "json_schema",
      json_schema: {
        name: "load_bearing_result",
        strict: true,
        schema: z.toJSONSchema(schema, { io: "output" }),
      },
    };
  }
  return body;
}

function isModelMissing(error: unknown): boolean {
  if (error instanceof OpenAiError) {
    if (error.code === "model_not_found") return true;
    if (error.status === 404) return true;
    return /model[^.]*not (found|available)/i.test(error.message);
  }
  return false;
}

function isTransient(error: unknown): boolean {
  if (error instanceof OpenAiError) return error.status === 429 || error.status >= 500 || error.status === 0;
  return false;
}

async function ask(opts: OpenAiCall, schema?: z.ZodType): Promise<OpenAiResult> {
  const cred = openaiCred();
  if (!cred) throw new Error("No OpenAI-compatible API key is configured.");

  const candidates = modelCandidates();
  const asked = candidates[0];
  let substitution: OpenAiResult["substitution"];

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    let strictSchemaFailed = false;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const useSchema = schema && !strictSchemaFailed ? schema : undefined;
        // Without strict json_schema the endpoint gets no constraint at all,
        // so say so in words — the caller's Zod gate still has the last word.
        const effOpts: OpenAiCall =
          schema && strictSchemaFailed && opts.user
            ? {
                ...opts,
                user: `${opts.user}\n\nReply with only a JSON object — no prose and no markdown fences.`,
              }
            : opts;
        const reply = await postChat(cred.baseUrl, cred.key, chatBody(effOpts, model, useSchema));
        if (!reply.text.trim() && attempt === 0) {
          // Reasoning models can spend the whole budget thinking and return
          // nothing. One retry, then the caller treats it as a failure.
          await sleep(500);
          continue;
        }
        return {
          text: reply.text,
          model,
          ...(substitution ? { substitution } : {}),
          inputTokens: 0,
          outputTokens: 0,
          truncated: reply.finishReason === "length",
        };
      } catch (error) {
        // A service that refuses strict json_schema gets one more chance with
        // an ordinary prompt; the Zod gate in the caller still decides.
        if (
          useSchemaFor(schema, strictSchemaFailed) &&
          /response_format|json_schema|schema/i.test(error instanceof Error ? error.message : "")
        ) {
          strictSchemaFailed = true;
          attempt -= 1;
          continue;
        }
        if (isTransient(error) && attempt === 0) {
          await sleep(700);
          continue;
        }
        if (isModelMissing(error) && i < candidates.length - 1) {
          substitution = { asked, answered: candidates[i + 1], reason: "the asked-for model was not available on this key" };
          break;
        }
        throw error;
      }
    }
  }
  throw new Error("No model answered on this key.");
}

function useSchemaFor(schema: z.ZodType | undefined, failed: boolean): boolean {
  return Boolean(schema) && !failed;
}


/**
 * True when the key in play talks to OpenAI itself, as opposed to an
 * OpenAI-compatible endpoint. Only OpenAI's own host offers the Responses
 * API's `web_search` tool; a compatible endpoint is offered the plain chat
 * protocol and nothing more, and must not be sent Responses-shaped requests.
 */
export function isNativeOpenAI(): boolean {
  const cred = openaiCred();
  if (!cred) return false;
  try {
    return new URL(cred.baseUrl).hostname === "api.openai.com";
  } catch {
    return false;
  }
}

export type OpenAiSearchResult = {
  text: string;
  model: string;
  /** Pages the search actually returned, from the reply's own citations. */
  sources: { url: string; title: string }[];
  substitution?: { asked: string; answered: string; reason: string };
};

/**
 * One call with OpenAI's hosted web search switched on (Responses API).
 *
 * The chat-completions protocol this file otherwise speaks has no search
 * tool; search lives on `/responses` as `tools: [{type: "web_search"}]`.
 * The reply carries its sources as url_citation annotations on the output
 * text — those annotations, not anything the model types into its prose,
 * are the list a citation may be checked against.
 *
 * Native OpenAI only (see `isNativeOpenAI`): compatible endpoints are never
 * sent this shape.
 */
export async function searchGenerate(opts: OpenAiCall & { user: string }): Promise<OpenAiSearchResult> {
  const cred = openaiCred();
  if (!cred) throw new Error("No OpenAI-compatible API key is configured.");
  if (!isNativeOpenAI()) throw new Error("Hosted web search is only available through OpenAI itself.");

  const candidates = modelCandidates();
  const asked = candidates[0];
  let substitution: OpenAiSearchResult["substitution"];

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    try {
      const response = await fetch(`${cred.baseUrl}/responses`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cred.key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          ...(opts.system ? { instructions: opts.system } : {}),
          input: opts.user,
          tools: [{ type: "web_search" }],
          ...(opts.maxTokens ? { max_output_tokens: opts.maxTokens } : {}),
        }),
        signal: AbortSignal.timeout(180_000),
      });

      if (!response.ok) {
        const raw = await response.text().catch(() => "");
        let message = raw.slice(0, 300);
        let code: string | null = null;
        try {
          const parsed = JSON.parse(raw) as { error?: { message?: string; code?: string | null } };
          if (parsed.error?.message) message = parsed.error.message;
          code = parsed.error?.code ?? null;
        } catch {
          // Not JSON — the raw text is the message.
        }
        throw new OpenAiError(`The model endpoint answered ${response.status}: ${message}`, response.status, code);
      }

      const data = (await response.json()) as {
        output?: {
          type?: string;
          content?: {
            type?: string;
            text?: string;
            annotations?: { type?: string; url?: string; title?: string }[];
          }[];
        }[];
      };

      const texts: string[] = [];
      const sources: { url: string; title: string }[] = [];
      const seen = new Set<string>();
      for (const item of data.output ?? []) {
        if (item.type !== "message") continue;
        for (const part of item.content ?? []) {
          if (part.type !== "output_text") continue;
          if (part.text) texts.push(part.text);
          for (const annotation of part.annotations ?? []) {
            if (annotation.type !== "url_citation" || !annotation.url || seen.has(annotation.url)) continue;
            seen.add(annotation.url);
            sources.push({ url: annotation.url, title: annotation.title?.trim() || annotation.url });
          }
        }
      }

      return {
        text: texts.join("").trim(),
        model,
        sources,
        ...(substitution ? { substitution } : {}),
      };
    } catch (error) {
      if (isModelMissing(error) && i < candidates.length - 1) {
        substitution = { asked, answered: candidates[i + 1], reason: "the asked-for model was not available on this key" };
        continue;
      }
      throw error;
    }
  }
  throw new Error("No model answered on this key.");
}

/** One prose call through the OpenAI-compatible endpoint. */
export async function generate(opts: OpenAiCall): Promise<OpenAiResult> {
  return ask(opts);
}

/**
 * One structured call: the same Zod gate as the other providers, reached by
 * asking for JSON. Strict `json_schema` where the endpoint honours it,
 * plain JSON + a local parse where it does not — either way nothing leaves
 * this function without passing the schema.
 */
export async function generateStructured<Schema extends z.ZodType>(
  schema: Schema,
  opts: OpenAiCall & { user: string }
): Promise<{
  data: z.infer<Schema>;
  model: string;
  substitution?: { asked: string; answered: string; reason: string };
  inputTokens: number;
  outputTokens: number;
  truncated: boolean;
}> {
  const result = await ask(opts, schema);
  const text = result.text.trim();
  const candidate = extractCandidate(text);
  if (!candidate) {
    throw new Error("the model returned no JSON object");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    throw new Error("the model returned JSON that did not parse");
  }
  const checked = schema.safeParse(parsed);
  if (!checked.success) {
    const issue = checked.error.issues[0];
    throw new Error(
      issue ? `Reply did not match the schema at ${issue.path.join(".") || "root"}: ${issue.message}` : "Reply did not match the schema"
    );
  }
  return {
    data: checked.data as z.infer<Schema>,
    model: result.model,
    ...(result.substitution ? { substitution: result.substitution } : {}),
    inputTokens: result.inputTokens,
    outputTokens: result.outputTokens,
    truncated: result.truncated,
  };
}

/** The JSON object in a reply: the reply itself, a fenced block, or the outermost braces. */
function extractCandidate(text: string): string | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  return candidate.slice(start, end + 1);
}
