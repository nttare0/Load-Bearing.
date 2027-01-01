import { test } from "node:test";
import assert from "node:assert/strict";
import {
  COMPATIBLE_PRESETS,
  EMPTY_SETTINGS,
  OPENAI_BASE_URL,
  OPENAI_DEFAULT_MODEL,
  checkKey,
  inferProvider,
  llmHeaders,
  maskKey,
  normalizeHttpsBaseUrl,
} from "../lib/byok";
import { credentialFrom } from "../lib/visitor";

/**
 * The settings sheet decides two things that matter: whether a pasted key is
 * the provider it claims to be, and what gets sent on a request. Getting the
 * second wrong either spends the operator's budget or leaks a key, so both are
 * pinned here.
 */

const GEMINI = "AIzaSyD-verylongfakebutwellformedkeyvalue12345";
const ANTHROPIC = "sk-ant-api03-verylongfakebutwellformedkeyvalue-12345";
const OPENAI = "sk-proj-Ab3dF6hJk9mN2pQ5rS8tVwXyZ0aBcDeFgHiJkLmNoPqRsTuVw";
const OPENROUTER = "sk-or-v1-" + "a1b2c3d4".repeat(8);
const GROQ = "gsk_verylongfakebutwellformedkeyvalue1234567890abcd";
const DEEPSEEK = "sk-" + "a1b2c3d4".repeat(4);
const UNKNOWN_SK = "sk-" + "z".repeat(40);

test("provider is inferred from the key itself", () => {
  assert.equal(inferProvider(GEMINI), "gemini");
  assert.equal(inferProvider(ANTHROPIC), "anthropic");
  assert.equal(inferProvider("hello"), null);
  assert.equal(inferProvider(""), null);
});

test("a well-formed key is accepted and reports its provider", () => {
  const checked = checkKey({ ...EMPTY_SETTINGS, key: GEMINI });
  assert.equal(checked.ok, true);
  if (checked.ok) assert.equal(checked.provider, "gemini");
});

test("whitespace inside a key is a refusal, with a reason that mentions it", () => {
  const checked = checkKey({ ...EMPTY_SETTINGS, key: "AIzaSyD-verylongfake butwellformed1234" });
  assert.equal(checked.ok, false);
  if (!checked.ok) assert.match(checked.reason, /space|line break/i);
});

test("a URL is not a key", () => {
  const checked = checkKey({ ...EMPTY_SETTINGS, key: "https://aistudio.google.com/apikey" });
  assert.equal(checked.ok, false);
  if (!checked.ok) assert.match(checked.reason, /URL/i);
});

test("picking the wrong provider names both of them", () => {
  const checked = checkKey({ ...EMPTY_SETTINGS, key: ANTHROPIC, provider: "gemini" });
  assert.equal(checked.ok, false);
  if (!checked.ok) {
    assert.match(checked.reason, /Gemini/i);
    assert.match(checked.reason, /Anthropic/i);
  }
});

test("naming the right provider is fine", () => {
  const checked = checkKey({ ...EMPTY_SETTINGS, key: ANTHROPIC, provider: "anthropic" });
  assert.equal(checked.ok, true);
});

test("no key means no headers — the deployment's key applies", () => {
  assert.deepEqual(llmHeaders(EMPTY_SETTINGS), {});
});

test("a malformed key sends nothing, rather than something wrong", () => {
  assert.deepEqual(llmHeaders({ ...EMPTY_SETTINGS, key: "not-a-key-at-all-really-truly" }), {});
});

test("a good key sends its provider alongside it", () => {
  const headers = llmHeaders({ ...EMPTY_SETTINGS, key: GEMINI });
  assert.equal(headers["x-llm-key"], GEMINI);
  assert.equal(headers["x-llm-provider"], "gemini");
});

test("a mask keeps the ends and drops the middle", () => {
  const masked = maskKey(ANTHROPIC);
  assert.ok(masked.startsWith(ANTHROPIC.slice(0, 8)));
  assert.ok(masked.endsWith(ANTHROPIC.slice(-4)));
  assert.ok(!masked.includes("wellformed"));
  assert.ok(maskKey("short").length <= 1);
});

test("an OpenAI key is inferred, and needs no further configuration", () => {
  assert.equal(inferProvider(OPENAI), "openai");
  const checked = checkKey({ ...EMPTY_SETTINGS, key: OPENAI });
  assert.equal(checked.ok, true);
  if (checked.ok) {
    assert.equal(checked.provider, "openai");
    assert.equal(checked.credential.baseUrl, OPENAI_BASE_URL);
    assert.equal(checked.credential.model, OPENAI_DEFAULT_MODEL);
  }
});

test("known compatible services are detected from their key shape, preset included", () => {
  assert.equal(inferProvider(OPENROUTER), "openai-compatible");
  assert.equal(inferProvider(GROQ), "openai-compatible");
  assert.equal(inferProvider(DEEPSEEK), "openai-compatible");

  const openrouter = checkKey({ ...EMPTY_SETTINGS, key: OPENROUTER });
  assert.equal(openrouter.ok, true);
  if (openrouter.ok) {
    assert.equal(openrouter.credential.baseUrl, "https://openrouter.ai/api/v1");
    assert.equal(openrouter.credential.model, "openai/gpt-5-mini");
  }
  const groq = checkKey({ ...EMPTY_SETTINGS, key: GROQ });
  assert.equal(groq.ok, true);
  if (groq.ok) assert.equal(groq.credential.baseUrl, "https://api.groq.com/openai/v1");
});

test("an NVIDIA NIM key is detected from its nvapi- prefix and gets the NIM endpoint", () => {
  const nvidia = "nvapi-" + "x".repeat(40);
  assert.equal(inferProvider(nvidia), "openai-compatible");
  const checked = checkKey({ ...EMPTY_SETTINGS, key: nvidia });
  assert.equal(checked.ok, true);
  if (checked.ok) {
    assert.equal(checked.credential.baseUrl, "https://integrate.api.nvidia.com/v1");
    assert.equal(checked.credential.model, "nvidia/nemotron-3.5-lightning-30b-a3b");
  }
});

test("an unrecognised compatible key must name its base URL and model", () => {
  const bare = checkKey({ ...EMPTY_SETTINGS, key: UNKNOWN_SK, provider: "openai-compatible" });
  assert.equal(bare.ok, false);
  if (!bare.ok) assert.match(bare.reason, /base URL/i);

  const named = checkKey({
    ...EMPTY_SETTINGS,
    key: UNKNOWN_SK,
    provider: "openai-compatible",
    baseUrl: "https://api.example.com/v1",
    model: "some-model-1",
  });
  assert.equal(named.ok, true);
  if (named.ok) {
    assert.equal(named.provider, "openai-compatible");
    assert.equal(named.credential.baseUrl, "https://api.example.com/v1");
    assert.equal(named.credential.model, "some-model-1");
  }
});

test("headers carry the base URL and model for the OpenAI family", () => {
  const headers = llmHeaders({ ...EMPTY_SETTINGS, key: OPENAI });
  assert.equal(headers["x-llm-provider"], "openai");
  assert.equal(headers["x-llm-base-url"], OPENAI_BASE_URL);
  assert.equal(headers["x-llm-model"], OPENAI_DEFAULT_MODEL);
});

test("picking OpenAI over a Gemini key names both providers", () => {
  const checked = checkKey({ ...EMPTY_SETTINGS, key: GEMINI, provider: "openai" });
  assert.equal(checked.ok, false);
  if (!checked.ok) {
    assert.match(checked.reason, /Gemini/);
    assert.match(checked.reason, /OpenAI/);
  }
});

test("base URLs must be public https addresses", () => {
  assert.equal(normalizeHttpsBaseUrl("https://api.deepseek.com/"), "https://api.deepseek.com");
  assert.equal(normalizeHttpsBaseUrl("http://api.deepseek.com"), null);
  assert.equal(normalizeHttpsBaseUrl("https://localhost:8080/v1"), null);
  assert.equal(normalizeHttpsBaseUrl("https://127.0.0.1/v1"), null);
  assert.equal(normalizeHttpsBaseUrl("https://user:pass@api.example.com/v1"), null);
  assert.equal(normalizeHttpsBaseUrl("not a url"), null);
});

test("the server resolves a bare OpenAI key to OpenAI's defaults", () => {
  const { credential, error } = credentialFrom(
    new Request("http://localhost/", { headers: { "x-llm-key": OPENAI } })
  );
  assert.equal(error, undefined);
  assert.equal(credential?.provider, "openai");
  assert.equal(credential?.baseUrl, OPENAI_BASE_URL);
  assert.equal(credential?.model, OPENAI_DEFAULT_MODEL);
});

test("the server honours a compatible claim with its base URL and model", () => {
  const { credential, error } = credentialFrom(
    new Request("http://localhost/", {
      headers: {
        "x-llm-key": UNKNOWN_SK,
        "x-llm-provider": "openai-compatible",
        "x-llm-base-url": "https://api.example.com/v1/",
        "x-llm-model": "some-model-1",
      },
    })
  );
  assert.equal(error, undefined);
  assert.equal(credential?.provider, "openai-compatible");
  assert.equal(credential?.baseUrl, "https://api.example.com/v1");
  assert.equal(credential?.model, "some-model-1");
});

test("the server refuses a non-https or loopback base URL, rather than calling it", () => {
  const { credential, error } = credentialFrom(
    new Request("http://localhost/", {
      headers: {
        "x-llm-key": UNKNOWN_SK,
        "x-llm-provider": "openai-compatible",
        "x-llm-base-url": "http://169.254.169.254/latest",
        "x-llm-model": "some-model-1",
      },
    })
  );
  assert.equal(credential, null);
  assert.match(error ?? "", /https/i);
});

test("a compatible key with no base URL is an error, never a silent fallback", () => {
  const { credential, error } = credentialFrom(
    new Request("http://localhost/", {
      headers: {
        "x-llm-key": UNKNOWN_SK,
        "x-llm-provider": "openai-compatible",
        "x-llm-model": "some-model-1",
      },
    })
  );
  assert.equal(credential, null);
  assert.match(error ?? "", /base URL/i);
});

test("no headers at all still means the deployment's key, with no error", () => {
  const { credential, error } = credentialFrom(new Request("http://localhost/"));
  assert.equal(credential, null);
  assert.equal(error, undefined);
});

test("a chosen Claude or Gemini model is sent with the key, and default means none", () => {
  const chosen = checkKey({ ...EMPTY_SETTINGS, key: ANTHROPIC, provider: "anthropic", model: "claude-haiku-4-5" });
  assert.equal(chosen.ok, true);
  if (chosen.ok) assert.equal(chosen.credential.model, "claude-haiku-4-5");

  const headers = llmHeaders({ ...EMPTY_SETTINGS, key: GEMINI, model: "gemini-3.6-flash" });
  assert.equal(headers["x-llm-model"], "gemini-3.6-flash");

  const deflt = llmHeaders({ ...EMPTY_SETTINGS, key: GEMINI, model: "" });
  assert.equal(deflt["x-llm-model"], undefined);
});

test("the server reads the chosen model for Claude and Gemini keys, and refuses a malformed one", () => {
  const gemini = credentialFrom(
    new Request("http://localhost/", { headers: { "x-llm-key": GEMINI, "x-llm-model": "gemini-3.5-flash-lite" } })
  );
  assert.equal(gemini.credential?.provider, "gemini");
  assert.equal(gemini.credential?.model, "gemini-3.5-flash-lite");

  const bad = credentialFrom(
    new Request("http://localhost/", { headers: { "x-llm-key": ANTHROPIC, "x-llm-model": "claude sonnet" } })
  );
  assert.equal(bad.credential, null);
  assert.ok(bad.error);
});

test("a compatible key tested from Settings carries its base URL and model to the server", () => {
  const key = "nvapi-" + "Qz9x".repeat(10);
  const headers = llmHeaders({ ...EMPTY_SETTINGS, key, provider: "openai-compatible" });
  const parsed = credentialFrom(new Request("http://localhost/", { headers }));
  assert.equal(parsed.error, undefined);
  assert.equal(parsed.credential?.baseUrl, "https://integrate.api.nvidia.com/v1");
  assert.equal(parsed.credential?.model, "nvidia/nemotron-3.5-lightning-30b-a3b");
});

test("the NVIDIA preset offers its models, and the first one is its default", () => {
  const nvidia = COMPATIBLE_PRESETS.find((preset) => preset.id === "nvidia");
  assert.ok(nvidia?.models && nvidia.models.length >= 2);
  assert.equal(nvidia.models[0], nvidia.model);
});
