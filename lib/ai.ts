import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { visitorCredential } from "./visitor";
import type { ChatImage } from "./images";
import type { ChatDocument } from "./documents";
import {
  geminiKey,
  geminiModel,
  geminiProject,
  GEMINI_MODELS,
  generate,
  generateStructured,
  groundedGenerate,
  takeModelSubstitution,
} from "./gemini";
import {
  openaiCred,
  openaiModel,
  isNativeOpenAI,
  searchGenerate,
  generate as generateOpenAI,
  generateStructured as generateOpenAIStructured,
} from "./openai";
import { providerLabel } from "./byok";

/**
 * Thin wrapper around one structured AI call: ask, validate, retry once
 * if the model colours outside the schema.
 *
 * Every provider, one interface. Claude stays the default when its key is
 * present — this app's prompts and its web-search pass were written against
 * it. Otherwise an OpenAI key (direct, or a compatible endpoint such as
 * OpenRouter or DeepSeek) or a Gemini key does the same work through the
 * same passes; a visitor's own key, in any of those shapes, decides alone.
 */

export type Provider = "anthropic" | "gemini" | "openai" | "openai-compatible";

export const CLAUDE_MODELS = [
  process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6",
  "claude-sonnet-4-5",
  "claude-haiku-4-5",
];

/** The model name the current provider will use. */
export function MODEL(): string {
  const active = provider();
  if (active === "gemini") return geminiModel();
  if (active === "openai" || active === "openai-compatible") return openaiModel();
  return claudeModels()[0];
}

/** Claude models to try in order: the visitor's chosen one first, then the deployment's list. */
function claudeModels(): string[] {
  const visitor = visitorCredential();
  if (visitor?.provider === "anthropic" && visitor.model) {
    return [visitor.model, ...CLAUDE_MODELS.filter((m) => m !== visitor.model)];
  }
  return [...CLAUDE_MODELS];
}

export function provider(): Provider {
  // A visitor's key decides on its own, whatever the deployment holds.
  const visitor = visitorCredential();
  if (visitor) return visitor.provider;
  // Gemini is the deployment default when its key is set. The other server
  // keys stay configured and are used only if Gemini has no key.
  if (geminiKey()) return "gemini";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (openaiCred()) return "openai";
  return "anthropic";
}

/** The human name of the active provider, for notes and health text. */
export function providerName(): string {
  return providerLabel(provider());
}

/** The Anthropic key in play: the visitor's, or the deployment's. */
export function anthropicKey(): string | null {
  const visitor = visitorCredential();
  if (visitor?.provider === "anthropic") return visitor.key;
  return process.env.ANTHROPIC_API_KEY ?? null;
}

export function hasApiKey(): boolean {
  if (visitorCredential()) return true;
  return Boolean(process.env.ANTHROPIC_API_KEY ?? openaiCred() ?? geminiKey());
}

/** What the health route reports. Never includes a key. */
export function describeProvider(): {
  ai: "configured" | "demo";
  provider: Provider | null;
  model: string | null;
  project: string | null;
} {
  if (!hasApiKey()) return { ai: "demo", provider: null, model: null, project: null };
  const active = provider();
  return {
    ai: "configured",
    provider: active,
    model: MODEL(),
    project: active === "gemini" ? geminiProject() : null,
  };
}

export function client(): Anthropic {
  const apiKey = anthropicKey();
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  return new Anthropic({ apiKey, maxRetries: 2 });
}

export type StructuredResult<T> = {
  data: T;
  model: string;
  /**
   * Set when the answer did not come from the model that was asked for. A
   * fallback that nobody mentions reads as a normal report in the UI while a
   * lighter model is doing the thinking, which is the one kind of downgrade a
   * tool like this must not hide.
   */
  substitution?: { asked: string; answered: string; reason: string };
  inputTokens: number;
  outputTokens: number;
  retries: number;
};

/**
 * Run one pass and return schema-valid JSON. Zod is the gate: if the model
 * returns impact "high" instead of a number, the pass is retried with the
 * validation error appended, rather than passed to the UI.
 */
export async function structuredPass<Schema extends z.ZodType>(opts: {
  system: string;
  user: string;
  schema: Schema;
  maxTokens?: number;
  attempts?: number;
  /** How hard to think. Gemini accepts low | medium | high; Claude ignores it. */
  thinkingLevel?: string | null;
}): Promise<StructuredResult<z.infer<Schema>>> {
  const active = provider();
  if (active === "gemini") return geminiPass(opts);
  if (active === "openai" || active === "openai-compatible") return openaiPass(opts);

  const attempts = opts.attempts ?? 2;
  const anthropic = client();
  let lastError: unknown = null;
  let prompt = opts.user;
  const models = claudeModels();
  let model = models[0];

  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const message = await anthropic.messages.parse({
        model,
        max_tokens: opts.maxTokens ?? 4096,
        system: opts.system,
        messages: [{ role: "user", content: prompt }],
        output_config: { format: zodOutputFormat(opts.schema) },
      });

      const parsed = message.parsed_output as z.infer<Schema> | null;
      if (!parsed) throw new Error("model returned no parseable output");

      return {
        data: parsed,
        model,
        inputTokens: message.usage?.input_tokens ?? 0,
        outputTokens: message.usage?.output_tokens ?? 0,
        retries: attempt,
      };
    } catch (error) {
      lastError = error;
      const messageText = error instanceof Error ? error.message : String(error);

      // Unknown model on this account: step down the aliases once each.
      if (/model/i.test(messageText) && /not[_ ]found|unknown|invalid/i.test(messageText)) {
        const next = models[models.indexOf(model) + 1];
        if (next) {
          model = next;
          attempt -= 1;
          continue;
        }
      }

      // Otherwise give the model its own mistake back and ask again.
      prompt = `${opts.user}\n\n---\nYour previous reply did not match the required JSON schema. The validator said:\n${messageText}\n\nReturn only the JSON object, with every field present and every enum value spelled exactly as defined.`;
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

/**
 * The same pass on Gemini. Temperature is held low because these passes are
 * extraction and scoring, where variety is the enemy: the same plan should read
 * the same way twice.
 */
async function geminiPass<Schema extends z.ZodType>(opts: {
  system: string;
  user: string;
  schema: Schema;
  maxTokens?: number;
  attempts?: number;
  thinkingLevel?: string | null;
}): Promise<StructuredResult<z.infer<Schema>>> {
  const attempts = opts.attempts ?? 2;
  let lastError: unknown = null;
  let prompt = opts.user;

  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const result = await generateStructured(opts.schema, {
        system: opts.system,
        user: prompt,
        maxTokens: opts.maxTokens ?? 4096,
        temperature: 0.2,
        thinkingLevel: opts.thinkingLevel,
      });
      if (result.truncated) {
        throw new Error("the reply was cut off at the token limit");
      }
      // Clear per-call state from earlier passes, then read this call's own.
      takeModelSubstitution();
      const substitution = result.substitution ?? takeModelSubstitution() ?? undefined;
      return {
        data: result.data as z.infer<Schema>,
        model: result.model,
        ...(substitution ? { substitution } : {}),
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        retries: attempt,
      };
    } catch (error) {
      lastError = error;
      const messageText = error instanceof Error ? error.message : String(error);
      prompt = `${opts.user}\n\n---\nYour previous reply did not match the required JSON schema. The validator said:\n${messageText}\n\nReturn only the JSON object, with every field present and every enum value spelled exactly as defined.`;
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

/**
 * The same pass on an OpenAI / OpenAI-compatible endpoint. The endpoint is
 * told to answer in JSON (strictly, where it honours that); the Zod gate is
 * what actually guarantees the shape, exactly as on the other providers.
 */
async function openaiPass<Schema extends z.ZodType>(opts: {
  system: string;
  user: string;
  schema: Schema;
  maxTokens?: number;
  attempts?: number;
  thinkingLevel?: string | null;
}): Promise<StructuredResult<z.infer<Schema>>> {
  const attempts = opts.attempts ?? 2;
  let lastError: unknown = null;
  let prompt = opts.user;

  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const result = await generateOpenAIStructured(opts.schema, {
        system: opts.system,
        user: prompt,
        maxTokens: opts.maxTokens ?? 4096,
        temperature: 0.2,
        thinkingLevel: opts.thinkingLevel,
      });
      if (result.truncated) {
        throw new Error("the reply was cut off at the token limit");
      }
      return {
        data: result.data as z.infer<Schema>,
        model: result.model,
        ...(result.substitution ? { substitution: result.substitution } : {}),
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        retries: attempt,
      };
    } catch (error) {
      lastError = error;
      const messageText = error instanceof Error ? error.message : String(error);
      prompt = `${opts.user}\n\n---\nYour previous reply did not match the required JSON schema. The validator said:\n${messageText}\n\nReturn only the JSON object, with every field present and every enum value spelled exactly as defined.`;
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

/**
 * One prose call, provider-agnostic. Used by the research route.
 *
 * `search` opts into the provider's own web search (Anthropic web_search,
 * Gemini Google Search grounding, OpenAI's hosted web search). It is off by
 * default — classification and key tests must never wander onto the web —
 * and the reply says whether anything was actually searched (`searched`),
 * so a caller can label freshness honestly. When a provider cannot search,
 * or the search call fails, the plain call runs instead and `searched` stays
 * unset: an unsearched answer labelled as one beats an error, and beats an
 * unsearched answer labelled as searched by a wide margin.
 */
export async function prose(opts: {
  system: string;
  turns: { role: "user" | "assistant"; content: string }[];
  maxTokens?: number;
  /** low | medium | high — the spine's thinking level, when the caller has one. */
  thinkingLevel?: string | null;
  /** Ask the provider to search the web before answering, where it can. */
  search?: boolean;
  /** Pictures for the last user turn. Search is not used when there are any. */
  images?: ChatImage[];
  /** PDFs for the last user turn, read natively where the provider can. */
  documents?: ChatDocument[];
}): Promise<{
  text: string;
  model: string;
  searched?: boolean;
  /** Pages the search actually returned, when the provider reports them. */
  sources?: { url: string; title: string }[];
}> {
  // Gemini folds the transcript into one user message; OpenAI search takes a
  // single input string. Both need this shape, so it is built once here.
  const transcript = opts.turns
    .map((turn) => `${turn.role === "user" ? "Q" : "A"}: ${turn.content}`)
    .join("\n\n");
  const images = opts.images ?? [];
  const documents = opts.documents ?? [];
  // The search paths take plain text; a question with files is answered from
  // the files, plainly.
  const search = opts.search && images.length === 0 && documents.length === 0;

  if (provider() === "gemini") {
    if (search) {
      try {
        const grounded = await groundedGenerate({
          system: opts.system,
          user: transcript,
          maxTokens: opts.maxTokens ?? 1024,
          temperature: 0.3,
          thinkingLevel: opts.thinkingLevel,
        });
        return {
          text: grounded.text,
          model: grounded.model,
          searched: grounded.sources.length > 0,
          sources: grounded.sources.length > 0 ? grounded.sources : undefined,
        };
      } catch {
        // Grounding refused or unreachable: answer plainly, labelled plainly.
      }
    }
    const result = await generate({
      system: opts.system,
      user: transcript,
      images,
      documents,
      maxTokens: opts.maxTokens ?? 1024,
      temperature: 0.3,
      thinkingLevel: opts.thinkingLevel,
    });
    return { text: result.text, model: result.model };
  }

  if (provider() === "openai" || provider() === "openai-compatible") {
    if (search && isNativeOpenAI()) {
      try {
        const searched = await searchGenerate({
          system: opts.system,
          user: transcript,
          maxTokens: opts.maxTokens ?? 1024,
        });
        return {
          text: searched.text.trim(),
          model: searched.model,
          searched: searched.sources.length > 0,
          sources: searched.sources.length > 0 ? searched.sources : undefined,
        };
      } catch {
        // Hosted search refused: the plain call below still answers.
      }
    }
    const result = await generateOpenAI({
      system: opts.system,
      turns: opts.turns,
      images,
      maxTokens: opts.maxTokens ?? 1024,
      temperature: 0.3,
      thinkingLevel: opts.thinkingLevel,
    });
    return { text: result.text.trim(), model: result.model };
  }

  // The last user turn carries the pictures, as image blocks before its text.
  const anthropicTurns = withAttachmentsOnLastUser(opts.turns, images, documents);

  if (search) {
    try {
      const searchedResponse = await client().messages.create({
        model: MODEL(),
        max_tokens: opts.maxTokens ?? 1024,
        system: opts.system,
        tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 3 }],
        messages: anthropicTurns,
      });
      const searchedText = searchedResponse.content
        .flatMap((block) => (block.type === "text" ? [block.text] : []))
        .join("\n")
        .trim();
      const searched = searchedResponse.content.some(
        (block) => block.type === "web_search_tool_result" || block.type === "server_tool_use"
      );
      const sources = anthropicSearchSources(searchedResponse.content);
      return {
        text: searchedText,
        model: MODEL(),
        searched,
        sources: sources.length > 0 ? sources : undefined,
      };
    } catch {
      // No web search on this key: fall through to the plain call.
    }
  }

  const response = await client().messages.create({
    model: MODEL(),
    max_tokens: opts.maxTokens ?? 1024,
    system: opts.system,
    messages: anthropicTurns,
  });
  const text = response.content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("\n")
    .trim();
  return { text, model: MODEL() };
}

export { GEMINI_MODELS, generate };

/**
 * Turns as Anthropic takes them: the last user turn gets its PDFs and pictures
 * as blocks, ahead of its text.
 */
function withAttachmentsOnLastUser(
  turns: { role: "user" | "assistant"; content: string }[],
  images: ChatImage[],
  documents: ChatDocument[]
): Anthropic.MessageParam[] {
  const last = turns.map((t) => t.role).lastIndexOf("user");
  return turns.map((turn, index) => {
    if (index !== last || (images.length === 0 && documents.length === 0)) {
      return { role: turn.role, content: turn.content };
    }
    return {
      role: turn.role,
      content: [
        ...documents.map((doc) => ({
          type: "document" as const,
          source: { type: "base64" as const, media_type: "application/pdf" as const, data: doc.data },
        })),
        ...images.map((image) => ({
          type: "image" as const,
          source: { type: "base64" as const, media_type: image.mime, data: image.data },
        })),
        { type: "text" as const, text: turn.content },
      ],
    };
  });
}

/**
 * The sources an Anthropic web-search reply actually returned, read off its
 * tool-result blocks — never off what the model types into its prose.
 * Deduplicated by URL, capped at eight: a chip list, not a bibliography.
 */
export function anthropicSearchSources(
  content: readonly { type?: string; content?: unknown }[]
): { url: string; title: string }[] {
  const seen = new Set<string>();
  const sources: { url: string; title: string }[] = [];
  for (const block of content) {
    if (block.type !== "web_search_tool_result" || !Array.isArray(block.content)) continue;
    for (const item of block.content) {
      if (typeof item !== "object" || item === null) continue;
      const { type, url, title } = item as { type?: unknown; url?: unknown; title?: unknown };
      if (type !== "web_search_result" || typeof url !== "string" || seen.has(url)) continue;
      seen.add(url);
      sources.push({ url, title: typeof title === "string" && title ? title : url });
      if (sources.length >= 8) return sources;
    }
  }
  return sources;
}
