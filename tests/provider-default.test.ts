import { test } from "node:test";
import assert from "node:assert/strict";
import { provider } from "../lib/ai";

function withEnv(vars: Record<string, string | undefined>, fn: () => void) {
  const saved: Record<string, string | undefined> = {};
  for (const key of Object.keys(vars)) {
    saved[key] = process.env[key];
    if (vars[key] === undefined) delete process.env[key];
    else process.env[key] = vars[key];
  }
  try {
    fn();
  } finally {
    for (const key of Object.keys(saved)) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
}

test("with both Gemini and NVIDIA keys set, Gemini is the default", () => {
  withEnv(
    { GEMINI_API_KEY: "test-gemini-key", OPENAI_API_KEY: "nvapi-test-key", ANTHROPIC_API_KEY: undefined },
    () => assert.equal(provider(), "gemini"),
  );
});

test("without a Gemini key, the NVIDIA key is used", () => {
  withEnv(
    { GEMINI_API_KEY: undefined, OPENAI_API_KEY: "nvapi-test-key", ANTHROPIC_API_KEY: undefined },
    () => assert.equal(provider(), "openai"),
  );
});
