"use client";

/**
 * How `AIConnect` is used, shown rather than described.
 *
 * Three live cards: the self-playing demo (no props), a controlled card
 * whose status the buttons below drive through every state, and a
 * Load-Bearing card whose "Continue" really fetches `/api/pulls` — the
 * side panel's feed — so the result it lands on is the live count, and a
 * failed fetch is thrown back into the card exactly as a failed OAuth
 * round-trip would be.
 */

import { useRef, useState } from "react";
import { Ban, Eye } from "lucide-react";
import AIConnect, { type ConnectStatus, type ConnectScope } from "@/components/ai-connect";
import { cn } from "@/lib/utils";

const SNIPPET_DEMO = `import AIConnect from "@/components/ai-connect";

// No props: the call starts, stops for access, and plays through
// when you click Continue.
<AIConnect />`;

const SNIPPET_CONTROLLED = `// Pass status and the card draws your call. onConnect runs your
// OAuth flow: resolve once connected, then move status on yourself.
const [status, setStatus] = useState<ConnectStatus>("needs-access");

<AIConnect
  status={status}
  error="GitHub refused the call"
  onConnect={async () => {
    await runOAuth();
    setStatus("running");          // retry the call…
    setTimeout(() => setStatus("done"), 1200);  // …and land it.
  }}
  onSkip={() => {}}
  skipped="Nothing was opened."
/>`;

const SNIPPET_LIVE = `// Load-Bearing shape: "connect" is a real read of /api/pulls,
// the same feed the side panel shows. The result line is whatever
// the feed returns; a failure throws into the card.
<AIConnect
  prompt="Show me the pull requests"
  agent="Load-Bearing"
  reason="to read the pull requests on nttare0/Load-Bearing."
  scopes={loadBearingScopes}
  running="Reading the pull requests"
  done="Read the pull requests"
  target="nttare0/Load-Bearing."
  status={status}
  result={result}
  answer={answer}
  onConnect={async () => {
    const res = await fetch("/api/pulls");
    if (!res.ok) throw new Error("The pull-request feed did not answer.");
    const data = await res.json();
    setResult(\`$\{data.counts.open\} open\`);
    setAnswer(
      \`Read $\{data.pulls.length\} recent pull requests — $\{data.counts.open\} open, $\{data.counts.merged\} merged.\`
    );
    setStatus("running");
    setTimeout(() => setStatus("done"), 1200);
  }}
/>`;

const LOAD_BEARING_SCOPES: ConnectScope[] = [
  {
    label: "Read pull requests and their state",
    icon: <Eye className="size-3.5" />,
  },
  {
    label: "Merge, close, or comment on pull requests",
    denied: true,
    icon: <Ban className="size-3.5" />,
  },
];

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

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

const pill = (active: boolean) =>
  cn(
    "rounded-full border px-3 py-1 text-[12.5px] transition-colors",
    active
      ? "border-[var(--to-accent)] bg-[var(--to-accent-soft)] text-[var(--to-ink)]"
      : "border-[var(--to-border)] text-[var(--to-ink-2)] hover:text-[var(--to-ink)]"
  );

export function AIConnectShowcase() {
  return (
    <div>
      <Section
        title="1 · The demo — no props"
        intro="Leave status out and the card drives itself: the call runs, stops at the access card, and — when you click Continue — connects, resumes, and lands the answer. “Not now” stops it before it ran."
      >
        <AIConnect />
        <div className="mt-4">
          <Snippet>{SNIPPET_DEMO}</Snippet>
        </div>
      </Section>

      <Section
        title="2 · Controlled — your status drives it"
        intro="Pass status and the card only draws: needs-access waits on the person, running is the call before access was asked for or after it was given, done lands the answer, error shows why it failed. The buttons drive the same prop your tool call would."
      >
        <ControlledCard />
        <div className="mt-4">
          <Snippet>{SNIPPET_CONTROLLED}</Snippet>
        </div>
      </Section>

      <Section
        title="3 · Live — Load-Bearing reads the repo"
        intro="This one is not a demo. Continue fetches /api/pulls — the feed behind the side panel — and the card lands on whatever it returns: the open count in the band, the totals in the answer. If the feed fails, the error throws into the card and it stays put, annoyed but honest. The scopes say what is true here: the app reads pull requests and never writes back."
      >
        <LiveCard />
        <div className="mt-4">
          <Snippet>{SNIPPET_LIVE}</Snippet>
        </div>
      </Section>

      <Section
        title="Props"
        intro="status is the switch: pass it and your app drives the steps; omit it and the demo plays. Everything else is wording, the scopes list, and the two callbacks."
      >
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[9rem_1fr]">
          {[
            ["prompt", "The user's bubble above the call. Only the demo draws one by default."],
            ["agent / agentLogo", "Your product's name and mark (~18px) on the left tile."],
            ["app / appLogo / appColor", "The app being connected, its mark, and the tile + button colour. Defaults to GitHub."],
            ["reason", "Why access is needed, e.g. “to open a pull request on acme/web”."],
            ["scopes", "ConnectScope[] — { label, denied?, icon? }. Denied scopes render struck-through grey with “Not asked”."],
            ["running / done", "The call's label while running and once landed."],
            ["target / result", "What the call works on (mono, in the band) and the short outcome on the right once done, e.g. “#142”."],
            ["answer / skipped", "What the assistant says after success, and after “Not now”."],
            ["status", "“needs-access” | “running” | “done” | “error”. Omit it and the demo drives."],
            ["error", "Why the call failed; shown in the band when status is “error”."],
            ["onConnect", "Runs your OAuth flow. Resolve once connected, then move status on; throw and the card stays with your message shown."],
            ["onSkip", "“Not now” only appears when you pass this."],
            ["className", "Extra classes on the root (max-w-md by default)."],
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

const CONTROL_STATES: { value: ConnectStatus; label: string }[] = [
  { value: "needs-access", label: "Needs access" },
  { value: "running", label: "Running" },
  { value: "done", label: "Done" },
  { value: "error", label: "Error" },
];

/** The controlled card: buttons below are the tool call's state machine. */
function ControlledCard() {
  const [status, setStatus] = useState<ConnectStatus>("needs-access");
  const [nonce, setNonce] = useState(0);
  const runRef = useRef(0);

  const drive = (next: ConnectStatus) => {
    runRef.current += 1;
    setNonce((n) => n + 1);
    setStatus(next);
  };

  const connect = async () => {
    const run = ++runRef.current;
    await sleep(1200);
    if (runRef.current !== run) return;
    setStatus("running");
    setTimeout(() => {
      if (runRef.current === run) setStatus("done");
    }, 1200);
  };

  return (
    <div>
      <AIConnect
        key={nonce}
        prompt="Open a PR with the theme fix"
        agent="Load-Bearing"
        reason="to open a pull request on nttare0/Load-Bearing."
        scopes={LOAD_BEARING_SCOPES}
        target="nttare0/Load-Bearing."
        running="Opening a pull request"
        done="Opened a pull request"
        answer="The call finished — in a real app this line is the reply your tool call earned."
        skipped="No problem — nothing was opened. The call can run again whenever you like."
        status={status}
        error="GitHub refused the call: branch protection blocked the push."
        onConnect={connect}
        onSkip={() => {}}
      />
      <div className="mt-4 flex flex-wrap gap-2" aria-label="Drive the card's status">
        {CONTROL_STATES.map((s) => (
          <button
            key={s.value}
            type="button"
            className={pill(status === s.value)}
            onClick={() => drive(s.value)}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}

interface PullsReply {
  pulls?: unknown[];
  counts?: { open: number; merged: number } | null;
}

/**
 * The live card: Continue really fetches the pull-request feed and the
 * card lands on the numbers it returns. A failed fetch throws into the
 * card, which shows the message and keeps the access card up.
 */
function LiveCard() {
  const [status, setStatus] = useState<ConnectStatus>("needs-access");
  const [result, setResult] = useState<string>();
  const [answer, setAnswer] = useState<string>();
  const [nonce, setNonce] = useState(0);
  const runRef = useRef(0);

  const reset = () => {
    runRef.current += 1;
    setNonce((n) => n + 1);
    setStatus("needs-access");
    setResult(undefined);
    setAnswer(undefined);
  };

  const connect = async () => {
    const run = ++runRef.current;
    const res = await fetch("/api/pulls");
    if (!res.ok) {
      throw new Error("The pull-request feed did not answer. Try again.");
    }
    const data = (await res.json()) as PullsReply;
    if (runRef.current !== run) return;
    const pulls = Array.isArray(data.pulls) ? data.pulls : [];
    setResult(data.counts ? `${data.counts.open} open` : undefined);
    setAnswer(
      data.counts
        ? `Read ${pulls.length} recent pull requests on nttare0/Load-Bearing. — ${data.counts.open} open right now, ${data.counts.merged} merged all-time.`
        : `Read ${pulls.length} recent pull requests on nttare0/Load-Bearing.; the all-time counts are unavailable right now.`
    );
    setStatus("running");
    setTimeout(() => {
      if (runRef.current === run) setStatus("done");
    }, 1200);
  };

  return (
    <div>
      <AIConnect
        key={nonce}
        prompt="Show me the pull requests"
        agent="Load-Bearing"
        reason="to read the pull requests on nttare0/Load-Bearing."
        scopes={LOAD_BEARING_SCOPES}
        running="Reading the pull requests"
        done="Read the pull requests"
        target="nttare0/Load-Bearing."
        status={status}
        result={result}
        answer={answer}
        onConnect={connect}
      />
      {(status === "done" || status === "error") && (
        <button
          type="button"
          className={cn(pill(false), "mt-4")}
          onClick={reset}
        >
          Run it again
        </button>
      )}
    </div>
  );
}
