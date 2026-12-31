"use client";

/**
 * How `AICodeRun` is used, shown rather than described.
 *
 * Three live cards, three ways in: no props (the component plays its own
 * demo), controlled props (your run drives status, the streamed code, the
 * active line, and only then stdout, bars, and the answer), and the error
 * state pinned to the line that failed. A fourth card is not a demo at all:
 * it posts to `/api/run` and draws whatever the deployment's interpreter
 * actually did.
 */

import { useEffect, useState } from "react";
import AICodeRun, { type CodeRunStatus } from "@/components/ai-code-run";

const SNIPPET_DEMO = `import AICodeRun from "@/components/ai-code-run";

// No props: plays the built-in demo line by line.
<AICodeRun />`;

const SNIPPET_CONTROLLED = `// Your code runner owns the state; the card only draws it.
<AICodeRun
  prompt="How many riders are online right now?"
  message="I'll check the live fleet and break it down by zone."
  filename="riders.py"
  status={status}            // "writing" | "running" | "done" | "error"
  code={streamedCode}        // grows line by line while writing
  activeLine={line}          // 1-based, while running
  stdout={done ? "128 riders online now" : undefined}
  bars={done ? [{ label: "North", value: 52 }, ...] : []}
  answer={done ? "..." : undefined}
  duration={done ? 2.4 : undefined}   // seconds, shown as "Ran in 2.4s"
  onRunAgain={restart}       // enables the card's replay button
/>`;

const SNIPPET_ERROR = `// A failed run keeps its marker on the line that failed,
// and stdout carries the error in red.
<AICodeRun
  filename="signups.py"
  code={script}
  status="error"
  activeLine={2}
  stdout="FileNotFoundError: 'signups.csv' not found"
/>`;

const SNIPPET_LIVE = `// The deployment runs it: POST the code, draw what comes back.
const res = await fetch("/api/run", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ code }),
});
const data = await res.json();
<AICodeRun
  filename="live.py"
  status={data.ok ? "done" : "error"}
  code={code}
  stdout={data.stdout || data.error}
  duration={data.ms / 1000}
/>`;

const SCRIPT = [
  `import pandas as pd`,
  `df = pd.read_csv("riders.csv")`,
  `online = df[df.status == "online"]`,
  `print(f"{len(online)} riders online now")`,
  `online.groupby("zone").size().plot.bar()`,
];
const ZONES = [
  { label: "North", value: 52 },
  { label: "South", value: 31 },
  { label: "East", value: 27 },
  { label: "West", value: 18 },
];

/**
 * A miniature runner: streams the script in, walks the active line down
 * it, then settles — exactly the signals a real code tool emits.
 */
function ControlledRun() {
  const [status, setStatus] = useState<CodeRunStatus>("writing");
  const [written, setWritten] = useState(0);
  const [line, setLine] = useState(1);

  useEffect(() => {
    if (status !== "writing") return;
    if (written >= SCRIPT.length) {
      setStatus("running");
      return;
    }
    const t = setTimeout(() => setWritten((w) => w + 1), 280);
    return () => clearTimeout(t);
  }, [status, written]);

  useEffect(() => {
    if (status !== "running") return;
    if (line > SCRIPT.length) {
      setStatus("done");
      return;
    }
    const t = setTimeout(() => setLine((l) => l + 1), 500);
    return () => clearTimeout(t);
  }, [status, line]);

  const restart = () => {
    setWritten(0);
    setLine(1);
    setStatus("writing");
  };
  const done = status === "done";
  const code = SCRIPT.slice(0, status === "writing" ? written : SCRIPT.length).join("\n");

  return (
    <AICodeRun
      prompt="How many riders are online right now?"
      message="I'll check the live fleet and break it down by zone."
      filename="riders.py"
      status={status}
      code={code}
      activeLine={status === "running" ? line : undefined}
      stdout={done ? "128 riders online now" : undefined}
      bars={done ? ZONES : []}
      answer={
        done
          ? "128 riders are online, about a third of the active fleet. North is carrying the load ahead of the lunch rush."
          : undefined
      }
      duration={done ? 2.4 : undefined}
      onRunAgain={restart}
    />
  );
}

/**
 * The live card: your code, the deployment's interpreter, nothing in between.
 *
 * Run posts to `/api/run`; the card then draws status/stdout/duration from
 * the response verbatim. Where execution is off (production without
 * `ALLOW_CODE_RUN=1`) or Python is absent, the response says so and the card
 * lands in its error state with that sentence — the failure is the output,
 * never a simulated run.
 */
function LiveRun() {
  const [codeText, setCodeText] = useState('print("hello from the runner")\nprint(2 + 3)');
  const [ranCode, setRanCode] = useState("");
  const [status, setStatus] = useState<CodeRunStatus | null>(null);
  const [stdout, setStdout] = useState<string | undefined>(undefined);
  const [duration, setDuration] = useState<number | undefined>(undefined);

  const run = async () => {
    setRanCode(codeText);
    setStatus("running");
    setStdout(undefined);
    setDuration(undefined);
    try {
      const res = await fetch("/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: codeText }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        stdout?: string;
        stderr?: string;
        error?: string;
        ms?: number;
      };
      if (!res.ok || !data.ok) {
        const detail = [data.stdout, data.stderr]
          .filter(Boolean)
          .join("\n")
          .trim();
        setStdout(detail || data.error || `The runner answered HTTP ${res.status}.`);
        setStatus("error");
        return;
      }
      setStdout(data.stdout?.trim() ? data.stdout.trimEnd() : "(no output)");
      if (typeof data.ms === "number") setDuration(data.ms / 1000);
      setStatus("done");
    } catch {
      setStdout("Could not reach /api/run.");
      setStatus("error");
    }
  };

  return (
    <div>
      <label htmlFor="code-run-live" className="sr-only">
        Python to run on this deployment
      </label>
      <textarea
        id="code-run-live"
        value={codeText}
        rows={5}
        spellCheck={false}
        onChange={(event) => setCodeText(event.target.value)}
        className="w-full rounded-[var(--to-radius-sm)] border border-[var(--to-border)] bg-[var(--to-surface)] p-3 font-mono text-[12.5px] leading-[1.6] text-[var(--to-ink)] outline-none focus:border-[var(--to-accent)]"
      />
      <button
        type="button"
        onClick={() => void run()}
        disabled={status === "running"}
        className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--to-accent)] px-3.5 py-1.5 text-xs font-medium text-[var(--to-on-accent)] transition-opacity disabled:opacity-50"
      >
        {status === "running" ? "Running…" : "Run it"}
      </button>
      {status && (
        <div className="mt-4">
          <AICodeRun
            prompt="Run this in the deployment's interpreter."
            message="Sending it to /api/run — what comes back is the whole result."
            filename="live.py"
            status={status}
            code={ranCode}
            stdout={stdout}
            duration={duration}
            onRunAgain={() => void run()}
          />
        </div>
      )}
    </div>
  );
}

function Snippet({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-[var(--to-radius-sm)] border border-[var(--to-border)] bg-[var(--to-surface)] p-3 font-mono text-[11.5px] leading-[1.6] text-[var(--to-ink-2)]">
      {children}
    </pre>
  );
}

function Section({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-12">
      <h2 className="text-[1.05rem] font-medium text-[var(--to-ink)]">{title}</h2>
      <p className="mt-1 max-w-[36rem] text-sm leading-relaxed text-[var(--to-ink-2)]">{intro}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function AICodeRunShowcase() {
  return (
    <div>
      <Section
        title="1 · The demo — no props"
        intro="Leave status and code out and the card plays a built-in demo line by line, chart included. Good for trying the component in thirty seconds; the Run-again button replays it."
      >
        <AICodeRun />
        <div className="mt-4">
          <Snippet>{SNIPPET_DEMO}</Snippet>
        </div>
      </Section>

      <Section
        title="2 · Controlled — your run drives it"
        intro="Pass status and the card becomes a pure drawing of your runner: feed it code as it streams in (writing), walk activeLine down the script (running), then hand over stdout, bars, answer, and duration when it settles (done). onRunAgain lights the replay button."
      >
        <ControlledRun />
        <div className="mt-4">
          <Snippet>{SNIPPET_CONTROLLED}</Snippet>
        </div>
      </Section>

      <Section
        title="3 · The error state"
        intro="Status error keeps the marker on the line that failed and prints stdout in red. No chart, no answer — the failure is the output."
      >
        <AICodeRun
          prompt="Plot weekly signups from the export."
          message="One moment — reading the export now."
          filename="signups.py"
          code={[
            `import pandas as pd`,
            `df = pd.read_csv("signups.csv")`,
            `df.groupby("week").size().plot.bar()`,
          ].join("\n")}
          status="error"
          activeLine={2}
          stdout="FileNotFoundError: 'signups.csv' not found"
        />
        <div className="mt-4">
          <Snippet>{SNIPPET_ERROR}</Snippet>
        </div>
      </Section>

      <Section
        title="4 · Live — the deployment runs it"
        intro="This one is not a demo. Run posts to /api/run, which executes the snippet in a real Python interpreter with the deployment's secrets stripped from its environment, a five-second limit, and capped output — then the card draws exactly what came back, stdout or traceback. Production deployments keep execution off unless ALLOW_CODE_RUN=1 is set, because a public runner is remote code execution by design; where it is off, the card shows that answer instead of pretending."
      >
        <LiveRun />
        <div className="mt-4">
          <Snippet>{SNIPPET_LIVE}</Snippet>
        </div>
      </Section>

      <Section
        title="Props"
        intro="Everything the card accepts. Only status decides whether the component or you are driving."
      >
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[9rem_1fr]">
          {[
            ["prompt", "The user's bubble above the run."],
            ["message", "What the assistant says before the code."],
            ["filename", "Shown in the card header (default script.py)."],
            ["code", "The script; while writing, pass it as it streams."],
            ["stdout", "What it printed — or the error, when it failed."],
            ["bars", "CodeRunBar[] { label, value } — the chart, drawn when done."],
            ["answer", "The reply under the card, shown once finished."],
            ["status", '"writing" | "running" | "done" | "error" — pass it to take control.'],
            ["activeLine", "1-based line running now (marker also pins here on error)."],
            ["duration", "Seconds; shown as “Ran in 2.4s” when done."],
            ["onRunAgain", "Enables the replay button once finished."],
            ["lineMs", "Demo only: ms per line during playback (default 320)."],
          ].map(([name, desc]) => (
            <div key={name} className="contents">
              <dt className="font-mono text-[12.5px] text-[var(--to-ink)]">{name}</dt>
              <dd className="text-[var(--to-ink-2)]">{desc}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </div>
  );
}
