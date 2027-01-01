/**
 * Bring your own model key.
 *
 * The deployment's key is the operator's, and it has a budget: on the free tier
 * that is twenty requests a day, which the five-pass pipeline spends in about
 * four plans. So a visitor who wants to use this properly brings their own key.
 *
 * What happens to it:
 *   - it is stored in this browser's localStorage, under this app's prefix;
 *   - it is mirrored into a same-site cookie so the server can use it if it ever
 *     needs to (it does not persist it either way);
 *   - it travels on each request as `x-llm-key` and is used for that request
 *     only. No route writes it to storage, to a log, or to a report.
 *
 * What must never happen: a key in a share link, a key in an exported report, a
 * key echoed back by an API. The three functions at the bottom of this file are
 * what the UI uses to keep that true.
 */

export const BYOK_STORAGE = "load-bearing:llm";

export type ProviderId = "anthropic" | "gemini" | "openai" | "openai-compatible";

export type Credential = {
  provider: ProviderId;
  key: string;
  /** OpenAI / OpenAI-compatible only: the API root, e.g. https://api.openai.com/v1. */
  baseUrl?: string;
  /** OpenAI / OpenAI-compatible only: the model to ask for on this key. */
  model?: string;
};

/** What the settings form holds: a chosen provider, or "auto" to infer one. */
export type LlmSettings = {
  provider: ProviderId | "auto";
  key: string;
  /** For OpenAI-compatible services: where the API lives. Empty means the
   *  provider's own default (OpenAI's, or the detected preset's). */
  baseUrl: string;
  /** For OpenAI / OpenAI-compatible: the model id on this key. Empty means
   *  the provider's default model. */
  model: string;
  /** Remember on this device. Off means it lives for the tab only. */
  remember: boolean;
  /**
   * Run on one of the deployment's own keys instead of a pasted one. Only
   * meaningful when `key` is empty; the server attaches its own key for it.
   */
  deploymentProvider: ProviderId | null;
  deploymentModel: string;
};

export const EMPTY_SETTINGS: LlmSettings = {
  provider: "auto",
  key: "",
  baseUrl: "",
  model: "",
  remember: true,
  deploymentProvider: null,
  deploymentModel: "",
};

/**
 * The models a visitor can pick for each provider whose list is known.
 * Client-safe on purpose: the server reads the same lists, so the choice in
 * Settings is always a model the server knows how to call. The first entry is
 * the default when nothing is chosen.
 */
export const CLAUDE_MODEL_CHOICES = ["claude-sonnet-4-6", "claude-sonnet-4-5", "claude-haiku-4-5"];
export const GEMINI_MODEL_CHOICES = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"];

export const MODEL_CHOICES: Partial<Record<ProviderId, string[]>> = {
  anthropic: CLAUDE_MODEL_CHOICES,
  gemini: GEMINI_MODEL_CHOICES,
};

export const OPENAI_BASE_URL = "https://api.openai.com/v1";
export const OPENAI_DEFAULT_MODEL = "gpt-5-mini";

/**
 * Known OpenAI-compatible services, by the shape of key they issue. Picking
 * one fills in its base URL and a starting model; both stay editable,
 * because a preset is a guess with good intentions, not a fact.
 */
export type CompatiblePreset = {
  id: string;
  label: string;
  baseUrl: string;
  model: string;
  /** Models to offer as one-click choices. The first is the preset's default. */
  models?: string[];
};

export const COMPATIBLE_PRESETS: CompatiblePreset[] = [
  { id: "openrouter", label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-5-mini" },
  { id: "deepseek", label: "DeepSeek", baseUrl: "https://api.deepseek.com", model: "deepseek-chat" },
  { id: "groq", label: "Groq", baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
  { id: "xai", label: "xAI", baseUrl: "https://api.x.ai/v1", model: "grok-4" },
  { id: "mistral", label: "Mistral", baseUrl: "https://api.mistral.ai/v1", model: "mistral-small-latest" },
  {
    id: "nvidia",
    label: "NVIDIA NIM",
    baseUrl: "https://integrate.api.nvidia.com/v1",
    // IDs as NVIDIA's own model list serves them (checked against the catalogue).
    model: "nvidia/nemotron-3.5-lightning-30b-a3b",
    models: [
      "nvidia/nemotron-3.5-lightning-30b-a3b",
      "z-ai/glm-5.3-flash",
      "minimaxai/minimax-m3.1-flash",
    ],
  },
];

export function providerLabel(provider: ProviderId): string {
  return {
    anthropic: "Anthropic",
    gemini: "Google Gemini",
    openai: "OpenAI",
    "openai-compatible": "OpenAI-compatible",
  }[provider];
}

/**
 * A visitor-supplied base URL, normalised or refused.
 *
 * This URL ends up fetched by the server with the visitor's key attached,
 * so the bar is: https only, no credentials embedded, no loopback, no
 * `.local` names, no IP literals. A deployment operator who needs a local
 * endpoint sets it in the environment instead, where it is their machine
 * trusting itself.
 */
export function normalizeHttpsBaseUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host === "metadata.google.internal" ||
    /^\d+\.\d+\.\d+\.\d+$/.test(host) ||
    host.includes(":")
  ) {
    return null;
  }
  return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
}

/**
 * Guess the provider from the key itself, because that is the one fact a person
 * pasting a key should not have to look up twice.
 *
 * Anthropic and Gemini have unmistakable shapes. OpenAI's `sk-…` shape is
 * shared by several OpenAI-compatible services, so the well-known prefixes
 * are matched first (OpenRouter, Groq, xAI, DeepSeek's hex keys) and plain
 * `sk-…` falls through to OpenAI proper. A compatible service with an
 * unrecognisable key is still usable: choose "OpenAI-compatible" in
 * Settings and give its base URL and a model.
 */
export function inferProvider(key: string): ProviderId | null {
  const trimmed = key.trim();
  if (!trimmed) return null;
  if (/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(trimmed) || trimmed.startsWith("sk-ant-")) return "anthropic";
  if (/^AIza[A-Za-z0-9_-]{30,}$/.test(trimmed) || trimmed.startsWith("AIza")) return "gemini";
  if (compatiblePresetForKey(trimmed)) return "openai-compatible";
  if (/^sk-(proj-)?[A-Za-z0-9_-]{20,}$/.test(trimmed)) return "openai";
  return null;
}

/** The known compatible service a key shape belongs to, if any. */
export function compatiblePresetForKey(key: string): CompatiblePreset | null {
  const trimmed = key.trim();
  if (trimmed.startsWith("sk-or-v1-")) return COMPATIBLE_PRESETS[0];
  // DeepSeek issues `sk-` followed by 32 hex characters — a shape OpenAI's
  // longer alphanumeric keys do not collide with in practice.
  if (/^sk-[0-9a-f]{32}$/i.test(trimmed)) return COMPATIBLE_PRESETS[1];
  if (trimmed.startsWith("gsk_")) return COMPATIBLE_PRESETS[2];
  if (trimmed.startsWith("xai-")) return COMPATIBLE_PRESETS[3];
  // NVIDIA NIM keys are account-scoped and carry the nvapi- prefix.
  if (trimmed.startsWith("nvapi-")) return COMPATIBLE_PRESETS[5];
  return null;
}

export type KeyCheck =
  | { ok: true; provider: ProviderId; credential: Credential }
  | { ok: false; reason: string };

/**
 * Validate what was typed, without ever printing the key back.
 *
 * The check is deliberately shape-based and not a live call: a paste that is
 * obviously wrong (whitespace in the middle, six characters, a URL) should not
 * cost a request to find out.
 */
export function checkKey(settings: LlmSettings): KeyCheck {
  const key = settings.key.trim();
  const baseUrlInput = (settings.baseUrl ?? "").trim();
  const modelInput = (settings.model ?? "").trim();

  if (!key) return { ok: false, reason: "Paste a key first." };
  if (/\s/.test(key)) return { ok: false, reason: "A key has no spaces in it — check for a line break in the paste." };
  if (/^https?:\/\//i.test(key)) return { ok: false, reason: "That is a URL, not a key." };
  if (key.length < 20) return { ok: false, reason: "That looks too short to be a key." };

  const inferred = inferProvider(key);
  const chosen = settings.provider;

  // An explicitly chosen OpenAI-compatible provider wins over a plain
  // OpenAI inference: several compatible services issue OpenAI-shaped keys,
  // and the person who typed a base URL knows where their key belongs.
  let effective: ProviderId | null = inferred;
  if (chosen === "openai-compatible" && (inferred === "openai" || inferred === null)) {
    effective = "openai-compatible";
  }

  if (!effective) {
    return {
      ok: false,
      reason:
        "That does not look like an Anthropic (sk-ant-…), Google AI Studio (AIza…), or OpenAI (sk-…) key. For another OpenAI-compatible service, choose Compatible below and add its base URL and a model.",
    };
  }

  if (chosen !== "auto" && chosen !== effective) {
    return {
      ok: false,
      reason: `You picked ${providerLabel(chosen)}, but that key looks like a ${providerLabel(effective)} key.`,
    };
  }

  if (modelInput && (/\s/.test(modelInput) || modelInput.length > 120)) {
    return { ok: false, reason: "That model name has spaces in it or is too long. Copy it exactly as the provider lists it." };
  }

  if (effective === "anthropic" || effective === "gemini") {
    return {
      ok: true,
      provider: effective,
      credential: { provider: effective, key, ...(modelInput ? { model: modelInput } : {}) },
    };
  }

  // OpenAI and OpenAI-compatible share one wire protocol; they differ only
  // in where the request goes and which model is named.
  if (baseUrlInput && !normalizeHttpsBaseUrl(baseUrlInput)) {
    return {
      ok: false,
      reason: "That base URL is not a public https address. Compatible services need an https endpoint like https://openrouter.ai/api/v1.",
    };
  }
  if (modelInput && (/\s/.test(modelInput) || modelInput.length > 120)) {
    return { ok: false, reason: "That model name has spaces in it or is too long. Copy it exactly as the provider lists it." };
  }

  const preset = effective === "openai-compatible" ? compatiblePresetForKey(key) : null;
  const baseUrl =
    normalizeHttpsBaseUrl(baseUrlInput) ??
    preset?.baseUrl ??
    (effective === "openai" ? OPENAI_BASE_URL : undefined);
  const model =
    modelInput || preset?.model || (effective === "openai" ? OPENAI_DEFAULT_MODEL : undefined);

  if (!baseUrl) {
    return {
      ok: false,
      reason: "An OpenAI-compatible service needs a base URL. Pick a preset below, or paste the endpoint (for example https://api.deepseek.com).",
    };
  }
  if (!model) {
    return {
      ok: false,
      reason: "An OpenAI-compatible service needs a model name. Pick a preset below, or copy the model id exactly as the provider lists it.",
    };
  }

  return { ok: true, provider: effective, credential: { provider: effective, key, baseUrl, model } };
}

/**
 * What the settings sheet says about where a key lives. One sentence, because
 * the honest answer is short: it does not leave this browser except to make the
 * request you asked for.
 */
export function credentialNote(provider: ProviderId): string {
  const who =
    provider === "gemini"
      ? "Google AI Studio"
      : provider === "anthropic"
        ? "Anthropic"
        : provider === "openai"
          ? "OpenAI"
          : "OpenAI-compatible";
  return `Requests run on your own ${who} key. It stays in this browser and is sent only to make the request you asked for — it is never stored on the server, never put in a shared link, and never written into a report.`;
}

/** `sk-ant-api03-abc…xyz9` — enough to recognise a key, not enough to use it. */
export function maskKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 10) return "…";
  return `${trimmed.slice(0, 8)}…${trimmed.slice(-4)}`;
}

/** The credential to send, or null when the visitor is using the deployment's. */
export function activeCredential(settings: LlmSettings): Credential | null {
  const checked = checkKey(settings);
  return checked.ok ? checked.credential : null;
}

/**
 * Headers for a request that should use the visitor's key. The server treats a
 * missing header as "use the deployment's own".
 */
export function llmHeaders(settings: LlmSettings): Record<string, string> {
  // No pasted key, but a chosen deployment provider: ask the server to use its
  // own key for that provider. A pasted key always wins over this.
  if (!settings.key.trim() && settings.deploymentProvider) {
    const headers: Record<string, string> = { "x-llm-deployment": settings.deploymentProvider };
    if (settings.deploymentModel) headers["x-llm-model"] = settings.deploymentModel;
    return headers;
  }
  const checked = checkKey(settings);
  if (!checked.ok) return {};
  const headers: Record<string, string> = {
    "x-llm-provider": checked.provider,
    "x-llm-key": checked.credential.key,
  };
  if (checked.credential.baseUrl) headers["x-llm-base-url"] = checked.credential.baseUrl;
  if (checked.credential.model) headers["x-llm-model"] = checked.credential.model;
  return headers;
}

// ---- storage ---------------------------------------------------------------

export function readSettings(): LlmSettings {
  if (typeof window === "undefined") return EMPTY_SETTINGS;
  try {
    const raw = window.localStorage.getItem(BYOK_STORAGE);
    if (!raw) return EMPTY_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<LlmSettings>;
    return {
      provider:
        parsed.provider === "anthropic" ||
        parsed.provider === "gemini" ||
        parsed.provider === "openai" ||
        parsed.provider === "openai-compatible"
          ? parsed.provider
          : "auto",
      key: typeof parsed.key === "string" ? parsed.key : "",
      baseUrl: typeof parsed.baseUrl === "string" ? parsed.baseUrl : "",
      model: typeof parsed.model === "string" ? parsed.model : "",
      remember: parsed.remember !== false,
      deploymentProvider:
        parsed.deploymentProvider === "anthropic" ||
        parsed.deploymentProvider === "gemini" ||
        parsed.deploymentProvider === "openai"
          ? parsed.deploymentProvider
          : null,
      deploymentModel: typeof parsed.deploymentModel === "string" ? parsed.deploymentModel : "",
    };
  } catch {
    return EMPTY_SETTINGS;
  }
}

/**
 * Save, and keep the cookie in step.
 *
 * A remembered key goes to localStorage; a forgotten one is removed from it and
 * survives only in React state for as long as the tab does. Either way the
 * cookie carries the key for the current session only, which is what the server
 * would read if a request ever arrived without the header.
 */
export function writeSettings(settings: LlmSettings): void {
  if (typeof window === "undefined") return;
  try {
    // A deployment choice is kept too: it is not a secret, and losing it on
    // reload would quietly switch the visitor back to the default.
    if (settings.remember && (settings.key.trim() || settings.deploymentProvider)) {
      window.localStorage.setItem(BYOK_STORAGE, JSON.stringify({ ...settings, key: settings.key.trim() }));
    } else {
      window.localStorage.removeItem(BYOK_STORAGE);
    }

    const value = settings.key.trim();
    if (value) {
      // Session cookie, SameSite=Strict, Secure on https: it dies with the tab
      // and is never sent from another site.
      const secure = window.location.protocol === "https:" ? "; Secure" : "";
      document.cookie = `lb_llm=${encodeURIComponent(value)}; path=/; SameSite=Strict${secure}`;
    } else {
      document.cookie = "lb_llm=; path=/; max-age=0; SameSite=Strict";
    }
  } catch {
    // Private mode, a full disk, a blocked cookie: none of it is worth a dialog.
    // The key still works for this page's requests, held in memory.
  }
}

export function clearSettings(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(BYOK_STORAGE);
  } catch {
    // nothing to clear
  }
  document.cookie = "lb_llm=; path=/; max-age=0; SameSite=Strict";
}
