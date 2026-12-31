import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { callerKey, limitHeaders, take } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const maxDuration = 30;
// A run is never cacheable: it executes, and its output is the caller's.
export const dynamic = "force-dynamic";

/**
 * Runs a snippet of Python and returns what it printed. This is the backend
 * the `AICodeRun` showcase card draws against: `writing → running → done` is
 * the card's view of one POST here.
 *
 * The honesty rules, because "run user code" is the one feature where a fake
 * is easy and a real one is dangerous:
 *
 * - **Off in production unless switched on.** Every submitted program runs
 *   with this process's OS privileges, so a public endpoint is remote code
 *   execution by design. Like `/api/selftest`, production requires
 *   `ALLOW_CODE_RUN=1`. Off returns a 404 that says so.
 * - **Secrets stay out of the child.** The interpreter gets a hand-built
 *   environment — `PATH` and Python's own safety flags, nothing else. No API
 *   key, token, or deployment variable crosses over.
 * - **Bounded, not sandboxed.** Isolated mode (`-I`: no user site-packages,
 *   no environment `PYTHONPATH`), a throwaway working directory that is
 *   deleted afterwards, a hard 5-second kill, capped output, and a per-caller
 *   hourly budget. That stops accidents and casual abuse loops; it does not
 *   make hostile code safe against the host itself. Do not enable this on a
 *   shared deployment you do not solely control.
 * - **No Python, no pretence.** Where `python3` does not exist (a Node-only
 *   serverless runtime, say) the answer is a 503 naming that fact — never a
 *   simulated run.
 */

const MAX_CODE_CHARS = 8_000;
const OUTPUT_CAP = 8_000;
const TIMEOUT_MS = 5_000;
const RUN_LIMIT = 30;

const NO_STORE = { "Cache-Control": "no-store" };

function allowed(): boolean {
  if (process.env.VERCEL_ENV !== "production") return true;
  return process.env.ALLOW_CODE_RUN === "1";
}

type RunResult = {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  /** The runner itself failed (no interpreter, spawn error) — not the code. */
  runnerError?: string;
};

function runPython(script: string, dir: string): Promise<RunResult> {
  return new Promise((resolve) => {
    const child = spawn("python3", ["-I", script], {
      cwd: dir,
      env: {
        PATH: process.env.PATH ?? "",
        NODE_ENV: process.env.NODE_ENV ?? "",
        HOME: dir,
        TMPDIR: dir,
        LANG: "C.UTF-8",
        PYTHONDONTWRITEBYTECODE: "1",
        PYTHONNOUSERSITE: "1",
      },
      stdio: ["ignore", "pipe", "pipe"],
    }) as ChildProcess;

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;

    const finish = (result: RunResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, TIMEOUT_MS);

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout = (stdout + chunk.toString("utf8")).slice(0, OUTPUT_CAP);
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr = (stderr + chunk.toString("utf8")).slice(0, OUTPUT_CAP);
    });
    child.on("error", () => {
      finish({
        exitCode: null,
        stdout,
        stderr,
        timedOut,
        runnerError:
          "Python 3 is not available on this deployment, so there is nothing here to run the code with.",
      });
    });
    child.on("close", (exitCode) => {
      finish({ exitCode, stdout, stderr, timedOut });
    });
  });
}

export async function POST(request: Request) {
  if (!allowed()) {
    return Response.json(
      {
        ok: false,
        error: "Code execution is off on this deployment. Set ALLOW_CODE_RUN=1 to enable it.",
      },
      { status: 404, headers: NO_STORE }
    );
  }

  const verdict = take(`code-run:${callerKey(request)}`, { limit: RUN_LIMIT });
  if (!verdict.ok) {
    return Response.json(
      { ok: false, error: `Too many runs — retry in ${verdict.retryAfter}s.` },
      { status: 429, headers: { ...limitHeaders(verdict), ...NO_STORE } }
    );
  }

  let body: { code?: unknown } | null = null;
  try {
    body = (await request.json()) as { code?: unknown };
  } catch {
    body = null;
  }
  const code = typeof body?.code === "string" ? body.code : null;
  if (!code?.trim()) {
    return Response.json({ ok: false, error: "No code to run." }, { status: 400, headers: NO_STORE });
  }
  if (code.length > MAX_CODE_CHARS) {
    return Response.json(
      { ok: false, error: `Code is ${code.length} characters; the limit is ${MAX_CODE_CHARS}.` },
      { status: 413, headers: NO_STORE }
    );
  }

  const dir = await mkdtemp(join(tmpdir(), "load-bearing-run-"));
  try {
    const script = join(dir, "script.py");
    await writeFile(script, code, "utf8");

    const started = Date.now();
    const result = await runPython(script, dir);
    const ms = Date.now() - started;

    if (result.runnerError) {
      return Response.json({ ok: false, error: result.runnerError, ms }, { status: 503, headers: NO_STORE });
    }
    if (result.timedOut) {
      return Response.json(
        {
          ok: false,
          error: `Timed out after ${TIMEOUT_MS / 1000}s and was stopped.`,
          stdout: result.stdout,
          ms,
        },
        { headers: NO_STORE }
      );
    }
    return Response.json(
      {
        ok: result.exitCode === 0,
        stdout: result.stdout,
        ...(result.stderr ? { stderr: result.stderr } : {}),
        ms,
      },
      { headers: NO_STORE }
    );
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}
