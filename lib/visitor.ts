import { AsyncLocalStorage } from "node:async_hooks";
import {
  CLAUDE_MODEL_CHOICES,
  COMPATIBLE_PRESETS,
  GEMINI_MODEL_CHOICES,
  inferProvider,
  normalizeHttpsBaseUrl,
  OPENAI_BASE_URL,
  OPENAI_DEFAULT_MODEL,
  type ProviderId,
} from "./byok";

/**
 * Whose key a request runs on.
 *
 * The five passes read their provider and key from the environment. That is
 * correct for the deployment's own key and useless for a visitor's, so the key
 * a visitor brought arrives on the request (`x-llm-key`, or the `lb_llm`
 * cookie) and is parked here for the life of that request. `lib/ai` and
 * `lib/gemini` ask this store before they ask the environment.
 *
 * Why a store rather than threading a parameter through: the pipeline makes
 * five calls across four modules, and every one of them would otherwise need to
 * learn about a feature that is not theirs. A request-scoped store keeps the
 * knowledge in one file and makes "no credential" the default everywhere else.
 *
 * The key is never logged, never stored, and never included in a response.
 */

export type VisitorCredential = {
  provider: ProviderId;
  key: string;
  baseUrl?: string;
  model?: string;
  /** True when the key is the deployment's own, chosen by the visitor rather than pasted. */
  deployment?: boolean;
};

type Store = { credential: VisitorCredential | null };

const store = new AsyncLocalStorage<Store>();

/** Run `fn` with this request's credential visible to every model call inside it. */
export function withVisitor<T>(credential: VisitorCredential | null, fn: () => T): T {
  return store.run({ credential }, fn);
}

/** The visitor's credential, if this request is running on one. */
export function visitorCredential(): VisitorCredential | null {
  return store.getStore()?.credential ?? null;
}

/**
 * Read the credential a request carries, and refuse anything malformed.
 *
 * Returns `{ credential }` for a usable key, `{ credential: null }` when the
 * request says nothing (the deployment's own key applies), and `{ error }` when
 * a key was sent but is not a key — because quietly falling back to the
 * deployment's key would spend the operator's budget on a request the visitor
 * meant to pay for.
 *
 * Provider inference is shared with the browser (`lib/byok`), so the key
 * Settings accepted is the key the server accepts. An explicit
 * `openai-compatible` claim wins over a plain OpenAI inference for the same
 * reason it does in the browser: compatible services issue OpenAI-shaped
 * keys, and the base URL header says where this one belongs. That URL is
 * re-validated here — a header is not trusted just because the client that
 * sent it passed its own check.
 */
export function credentialFrom(request: Request): {
  credential: VisitorCredential | null;
  error?: string;
} {
  const header = request.headers.get("x-llm-key")?.trim() ?? "";
  const cookie = readCookie(request.headers.get("cookie") ?? "", "lb_llm");
  const key = header || cookie;

  if (!key) {
    // No pasted key: the visitor may still have chosen one of this deployment's
    // own providers. The server supplies that key; it is never sent back.
    const chosen = request.headers.get("x-llm-deployment")?.trim() ?? "";
    if (!chosen) return { credential: null };
    return deploymentCredential(chosen, request.headers.get("x-llm-model")?.trim() ?? "");
  }

  if (/\s/.test(key) || key.length < 20) {
    return { credential: null, error: "That key looks malformed. Paste it again in Settings." };
  }

  const inferred = inferProvider(key);
  const claimedRaw = request.headers.get("x-llm-provider")?.trim() ?? "";
  const claimed: ProviderId | "auto" | null =
    claimedRaw === "anthropic" ||
    claimedRaw === "gemini" ||
    claimedRaw === "openai" ||
    claimedRaw === "openai-compatible" ||
    claimedRaw === "auto"
      ? claimedRaw
      : null;

  const compatibleClaim = claimed === "openai-compatible" && (inferred === "openai" || inferred === null);
  const effective: ProviderId | null = compatibleClaim ? "openai-compatible" : inferred;

  if (!effective) {
    return {
      credential: null,
      error:
        "That key is not an Anthropic (sk-ant-…), Google AI Studio (AIza…), or OpenAI (sk-…) key. For another OpenAI-compatible service, choose Compatible in Settings and add its base URL and a model.",
    };
  }

  if (claimed && claimed !== "auto" && claimed !== effective) {
    return {
      credential: null,
      error: `The key you sent is a ${effective} key, but it was labelled ${claimed}.`,
    };
  }

  if (effective === "anthropic" || effective === "gemini") {
    const chosen = request.headers.get("x-llm-model")?.trim() ?? "";
    if (chosen && (/\s/.test(chosen) || chosen.length > 120)) {
      return { credential: null, error: "That model name looks malformed. Copy it exactly as the provider lists it." };
    }
    return { credential: { provider: effective, key, ...(chosen ? { model: chosen } : {}) } };
  }

  // OpenAI / OpenAI-compatible: resolve where this request goes. Native
  // OpenAI defaults are filled here so a bare sk-… key works with no
  // further settings; a compatible endpoint must name its base and model.
  const baseHeader = request.headers.get("x-llm-base-url")?.trim() ?? "";
  const modelHeader = request.headers.get("x-llm-model")?.trim() ?? "";

  if (modelHeader && (/\s/.test(modelHeader) || modelHeader.length > 120)) {
    return { credential: null, error: "That model name looks malformed. Copy it exactly as the provider lists it." };
  }

  let baseUrl: string | undefined;
  if (baseHeader) {
    const normalized = normalizeHttpsBaseUrl(baseHeader);
    if (!normalized) {
      return {
        credential: null,
        error: "That base URL is not a public https address, so the server will not call it. Check it in Settings.",
      };
    }
    baseUrl = normalized;
  } else if (effective === "openai") {
    baseUrl = OPENAI_BASE_URL;
  }

  const model = modelHeader || (effective === "openai" ? OPENAI_DEFAULT_MODEL : "");

  if (!baseUrl) {
    return {
      credential: null,
      error: "An OpenAI-compatible key needs a base URL. Add it in Settings, or pick a preset there.",
    };
  }
  if (!model) {
    return {
      credential: null,
      error: "An OpenAI-compatible key needs a model name. Add it in Settings, or pick a preset there.",
    };
  }

  return { credential: { provider: effective, key, baseUrl, model } };
}

function readCookie(header: string, name: string): string {
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) {
      try {
        return decodeURIComponent(rest.join("="));
      } catch {
        return "";
      }
    }
  }
  return "";
}

/**
 * The deployment's own key for a provider the visitor chose, with the server
 * supplying the key. Only the three providers that have a deployment key are
 * accepted, and the model name is checked like any other.
 */
export function deploymentCredential(
  provider: string,
  modelHeader: string
): { credential: VisitorCredential | null; error?: string } {
  if (modelHeader && (/\s/.test(modelHeader) || modelHeader.length > 120)) {
    return { credential: null, error: "That model name looks malformed. Copy it exactly as the provider lists it." };
  }
  const notSet = (label: string) => ({
    credential: null,
    error: `${label} is not configured on this deployment, so it cannot be chosen here.`,
  });
  const model = (fallback: string) => modelHeader || fallback;

  if (provider === "anthropic") {
    const key = process.env.ANTHROPIC_API_KEY?.trim();
    if (!key) return notSet("Anthropic");
    return { credential: { provider: "anthropic", key, model: model(CLAUDE_MODEL_CHOICES[0]), deployment: true } };
  }
  if (provider === "gemini") {
    const key = (
      process.env.GEMINI_API_KEY ??
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ??
      process.env.GOOGLE_API_KEY ??
      ""
    ).trim();
    if (!key) return notSet("Gemini");
    return {
      credential: { provider: "gemini", key, model: model(process.env.GEMINI_MODEL ?? GEMINI_MODEL_CHOICES[0]), deployment: true },
    };
  }
  if (provider === "openai") {
    const key = process.env.OPENAI_API_KEY?.trim();
    if (!key) return notSet("OpenAI-compatible");
    const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || OPENAI_BASE_URL).replace(/\/+$/, "");
    const native = new URL(baseUrl).hostname === "api.openai.com";
    return {
      credential: {
        provider: native ? "openai" : "openai-compatible",
        key,
        baseUrl,
        model: model(process.env.OPENAI_MODEL?.trim() || OPENAI_DEFAULT_MODEL),
        deployment: true,
      },
    };
  }
  return { credential: null, error: "That provider is not one this deployment has a key for." };
}

export type DeploymentOption = {
  provider: ProviderId;
  label: string;
  /** The model this deployment uses unless the visitor picks another. */
  model: string;
  /** Models the visitor can pick from, the default first. */
  models: string[];
};

/**
 * Which of the deployment's own keys are configured, and what each would run.
 * Reports facts only: the keys themselves never leave the server.
 */
export function deploymentOptions(): DeploymentOption[] {
  const out: DeploymentOption[] = [];
  if (process.env.ANTHROPIC_API_KEY?.trim()) {
    out.push({ provider: "anthropic", label: "Anthropic", model: CLAUDE_MODEL_CHOICES[0], models: CLAUDE_MODEL_CHOICES });
  }
  const gemini = (
    process.env.GEMINI_API_KEY ??
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ??
    process.env.GOOGLE_API_KEY ??
    ""
  ).trim();
  if (gemini) {
    const model = process.env.GEMINI_MODEL ?? GEMINI_MODEL_CHOICES[0];
    out.push({
      provider: "gemini",
      label: "Gemini",
      model,
      models: [model, ...GEMINI_MODEL_CHOICES.filter((m) => m !== model)],
    });
  }
  if (process.env.OPENAI_API_KEY?.trim()) {
    const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || OPENAI_BASE_URL).replace(/\/+$/, "");
    const preset = COMPATIBLE_PRESETS.find((p) => p.baseUrl === baseUrl);
    const model = process.env.OPENAI_MODEL?.trim() || preset?.model || OPENAI_DEFAULT_MODEL;
    const models = preset?.models ?? [model];
    out.push({
      provider: "openai",
      label: preset?.label ?? (new URL(baseUrl).hostname === "api.openai.com" ? "OpenAI" : "OpenAI-compatible"),
      model,
      models: [model, ...models.filter((m) => m !== model)],
    });
  }
  return out;
}
