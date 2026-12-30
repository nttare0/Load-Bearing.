import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { POST } from "../app/api/run/route";

/**
 * The code runner is real or it is nothing: these tests execute actual Python
 * through the actual route. Skipped wholesale where `python3` is absent —
 * on a machine without an interpreter the route honestly answers 503, which
 * is a deployment fact, not a test failure.
 */

const hasPython = spawnSync("python3", ["--version"], { encoding: "utf8" }).status === 0;

function run(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request("http://localhost/api/run", {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "run-route-test", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
}

type RunAnswer = {
  ok?: boolean;
  stdout?: string;
  stderr?: string;
  error?: string;
  ms?: number;
};

test("runs Python and returns its stdout verbatim", { skip: !hasPython && "python3 not available" }, async () => {
  const res = await run({ code: "print(2 + 3)" });
  assert.equal(res.status, 200);
  const data = (await res.json()) as RunAnswer;
  assert.equal(data.ok, true);
  assert.equal(data.stdout, "5\n");
  assert.equal(typeof data.ms, "number");
});

test("a failing program comes back as a failed run with its traceback", { skip: !hasPython && "python3 not available" }, async () => {
  const res = await run({ code: "print(1 / 0)" });
  assert.equal(res.status, 200);
  const data = (await res.json()) as RunAnswer;
  assert.equal(data.ok, false);
  assert.match(data.stderr ?? "", /ZeroDivisionError/);
});

test("an endless loop is stopped at the timeout, not waited out", { skip: !hasPython && "python3 not available" }, async () => {
  const res = await run({ code: "while True:\n    pass" });
  const data = (await res.json()) as RunAnswer;
  assert.equal(data.ok, false);
  assert.match(data.error ?? "", /Timed out/);
});

test("empty and oversized code are refused before anything runs", { skip: !hasPython && "python3 not available" }, async () => {
  assert.equal((await run({ code: "   " })).status, 400);
  assert.equal((await run({ code: "x".repeat(9_000) })).status, 413);
  assert.equal((await run("not json")).status, 400);
});

test("the child does not inherit the deployment's environment", { skip: !hasPython && "python3 not available" }, async () => {
  const prior = process.env.LB_TEST_SECRET;
  process.env.LB_TEST_SECRET = "should-not-leak";
  try {
    const res = await run({
      code: "import os\nprint('LB_TEST_SECRET' in os.environ)",
    });
    const data = (await res.json()) as RunAnswer;
    assert.equal(data.stdout, "False\n");
  } finally {
    if (prior === undefined) delete process.env.LB_TEST_SECRET;
    else process.env.LB_TEST_SECRET = prior;
  }
});

test("production keeps execution off unless ALLOW_CODE_RUN=1", async () => {
  const priorEnv = process.env.VERCEL_ENV;
  const priorAllow = process.env.ALLOW_CODE_RUN;
  process.env.VERCEL_ENV = "production";
  delete process.env.ALLOW_CODE_RUN;
  try {
    const res = await run({ code: "print(1)" });
    assert.equal(res.status, 404);
    const data = (await res.json()) as RunAnswer;
    assert.match(data.error ?? "", /ALLOW_CODE_RUN=1/);
  } finally {
    if (priorEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = priorEnv;
    if (priorAllow === undefined) delete process.env.ALLOW_CODE_RUN;
    else process.env.ALLOW_CODE_RUN = priorAllow;
  }
});
