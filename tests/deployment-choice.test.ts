import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_SETTINGS, llmHeaders } from "../lib/byok";
import { credentialFrom, deploymentOptions } from "../lib/visitor";

const FAKE_GEMINI = "AIza" + "g".repeat(36);
const FAKE_NVIDIA = "nvapi-" + "n".repeat(40);

function withEnv(vars: Record<string, string | undefined>, fn: () => void) {
  const saved: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(vars)) {
    saved[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    fn();
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test("a chosen deployment provider makes the browser send no key, only the choice", () => {
  const headers = llmHeaders({ ...EMPTY_SETTINGS, deploymentProvider: "gemini", deploymentModel: "gemini-3.6-flash" });
  assert.equal(headers["x-llm-deployment"], "gemini");
  assert.equal(headers["x-llm-model"], "gemini-3.6-flash");
  assert.equal(headers["x-llm-key"], undefined);
});

test("a pasted key always wins over a deployment choice", () => {
  const headers = llmHeaders({ ...EMPTY_SETTINGS, key: FAKE_NVIDIA, deploymentProvider: "gemini" });
  assert.equal(headers["x-llm-key"], FAKE_NVIDIA);
  assert.equal(headers["x-llm-deployment"], undefined);
});

test("the server attaches its own Gemini key for a chosen deployment provider, and reports it as the deployment's", () => {
  withEnv({ GEMINI_API_KEY: FAKE_GEMINI, GEMINI_MODEL: undefined }, () => {
    const req = new Request("http://localhost/", { headers: { "x-llm-deployment": "gemini", "x-llm-model": "gemini-3.5-flash-lite" } });
    const parsed = credentialFrom(req);
    assert.equal(parsed.error, undefined);
    assert.equal(parsed.credential?.provider, "gemini");
    assert.equal(parsed.credential?.key, FAKE_GEMINI);
    assert.equal(parsed.credential?.model, "gemini-3.5-flash-lite");
    assert.equal(parsed.credential?.deployment, true);
  });
});

test("a deployment provider without a configured key is refused, not silently replaced", () => {
  withEnv({ ANTHROPIC_API_KEY: undefined }, () => {
    const parsed = credentialFrom(new Request("http://localhost/", { headers: { "x-llm-deployment": "anthropic" } }));
    assert.equal(parsed.credential, null);
    assert.match(parsed.error ?? "", /not configured/);
  });
});

test("an unknown deployment provider or a malformed model is refused", () => {
  const unknown = credentialFrom(new Request("http://localhost/", { headers: { "x-llm-deployment": "mystery" } }));
  assert.equal(unknown.credential, null);
  assert.ok(unknown.error);
  withEnv({ GEMINI_API_KEY: FAKE_GEMINI }, () => {
    const bad = credentialFrom(new Request("http://localhost/", { headers: { "x-llm-deployment": "gemini", "x-llm-model": "two words" } }));
    assert.equal(bad.credential, null);
  });
});

test("the deployment options list only configured providers, and never a key", () => {
  withEnv({ GEMINI_API_KEY: FAKE_GEMINI, ANTHROPIC_API_KEY: undefined, OPENAI_API_KEY: FAKE_NVIDIA, OPENAI_BASE_URL: "https://integrate.api.nvidia.com/v1", OPENAI_MODEL: "nvidia/nemotron-3.5-lightning-30b-a3b" }, () => {
    const options = deploymentOptions();
    assert.deepEqual(options.map((o) => o.provider), ["gemini", "openai"]);
    assert.equal(options[1].label, "NVIDIA NIM");
    assert.equal(JSON.stringify(options).includes(FAKE_GEMINI), false, "keys are never listed");
    assert.equal(JSON.stringify(options).includes(FAKE_NVIDIA), false, "keys are never listed");
  });
});
