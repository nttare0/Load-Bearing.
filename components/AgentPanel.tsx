"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  Check,
  CircleCheck,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Loader2,
  Play,
  RotateCcw,
  Square,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AGENT_MAX_STEPS } from "@/lib/composio";
import type { AgentProposal, AgentTranscriptEntry } from "@/lib/agent";
import { maskKey, llmHeaders, readSettings } from "@/lib/byok";

/**
 * Act: the harness as an inline activity card in the thread.
 *
 * The loop this screen drives, in the open:
 *
 *   goal → the model proposes ONE step → you read the exact call and
 *   approve or reject it → an approved call runs on Composio → its result
 *   joins the transcript → propose the next step.
 *
 * Nothing executes from the model, and nothing executes from this page's
 * say-so alone: the server signs each proposal and runs only what its
 * signature covers (lib/agent.ts). What you see in the approval card —
 * tool name, summary, and the full arguments as JSON — is byte-for-byte
 * what runs. If you would not sign it, reject it; the rejection goes back
 * into the transcript and the planner proposes around it.
 *
 * The step budget (AGENT_MAX_STEPS) counts proposals, approved or not, so
 * rejecting in a circle still ends. Starting a new goal resets it.
 */

const COMPOSIO_STORAGE = "load-bearing:composio";

type Entry = AgentTranscriptEntry & { call?: { name: string; argsJson: string } };

type Pending =
  | { kind: "tool"; proposal: Extract<AgentProposal, { kind: "tool" }>; token: string }
  | { kind: "ask_user"; proposal: Extract<AgentProposal, { kind: "ask_user" }> };

function readComposioKey(): string {
  try {
    return window.localStorage.getItem(COMPOSIO_STORAGE) ?? "";
  } catch {
    return "";
  }
}

export function AgentPanel({
  autoGoal,
  onFinish,
}: {
  /** A goal sent through the composer. A new nonce starts a fresh run and
   *  proposes its first step automatically. */
  autoGoal?: { text: string; nonce: number } | null;
  /** Called with the closing summary when the model finishes a goal, so the
   *  thread keeps a record of the act run after the panel closes. */
  onFinish?: (summary: string) => void;
}) {
  const [goal, setGoal] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [step, setStep] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState<"proposing" | "executing" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [answer, setAnswer] = useState("");

  const [keyDraft, setKeyDraft] = useState("");
  const [storedKey, setStoredKey] = useState("");
  const [reveal, setReveal] = useState(false);

  const [serverModel, setServerModel] = useState<string | null>(null);
  const [serverComposio, setServerComposio] = useState<boolean | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setStoredKey(readComposioKey());
    fetch("/api/agent")
      .then((r) => r.json())
      .then((data: { model?: string; composio?: { configured?: boolean } }) => {
        setServerModel(data.model ?? null);
        setServerComposio(data.composio?.configured ?? null);
      })
      .catch(() => undefined);
  }, []);

  const headers = useCallback((): Record<string, string> => {
    const base = llmHeaders(readSettings());
    return storedKey ? { ...base, "x-composio-key": storedKey } : base;
  }, [storedKey]);

  const append = useCallback((entry: Entry) => {
    setEntries((prev) => [...prev, entry].slice(-40));
  }, []);

  const propose = useCallback(async (goalOverride?: string, entriesOverride?: Entry[], stepOverride?: number) => {
    const cleanGoal = (goalOverride ?? goal).trim();
    const baseEntries = entriesOverride ?? entries;
    const baseStep = stepOverride ?? step;
    if (cleanGoal.length < 10) {
      setError("State the goal as an outcome — “Send the standup summary to #general” — not a topic.");
      return;
    }
    if (baseStep >= AGENT_MAX_STEPS) {
      setError(`The ${AGENT_MAX_STEPS}-step budget for this goal is spent. Start a new goal to reset it.`);
      return;
    }
    setError(null);
    setBusy("proposing");
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers() },
        body: JSON.stringify({
          action: "propose",
          goal: cleanGoal,
          step: baseStep + 1,
          transcript: baseEntries.map(({ kind, text }) => ({ kind, text })),
        }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? `Proposing failed (HTTP ${response.status}).`);
        return;
      }
      const proposal = data.proposal as AgentProposal;
      setStep((value) => value + 1);

      if (proposal.kind === "finish") {
        append({ kind: "finish", text: proposal.summary });
        onFinish?.(proposal.summary);
        setDone(true);
        return;
      }
      if (proposal.kind === "ask_user") {
        append({ kind: "proposal", text: `${proposal.thought}\n${proposal.summary}` });
        setPending({ kind: "ask_user", proposal });
        return;
      }
      append({ kind: "proposal", text: `${proposal.thought}\n${proposal.summary}` });
      setPending({ kind: "tool", proposal, token: data.approval?.token ?? "" });
    } catch (caught) {
      if ((caught as Error)?.name !== "AbortError") {
        setError("Could not reach the agent route. Nothing was proposed or executed.");
      }
    } finally {
      setBusy(null);
      abortRef.current = null;
    }
  }, [goal, step, entries, headers, append, onFinish]);

  const lastAutoNonce = useRef(0);
  useEffect(() => {
    if (!autoGoal || autoGoal.nonce === lastAutoNonce.current) return;
    lastAutoNonce.current = autoGoal.nonce;
    setGoal(autoGoal.text);
    setEntries([]);
    setStep(0);
    setPending(null);
    setDone(false);
    setError(null);
    setAnswer("");
    void propose(autoGoal.text, [], 0);
  }, [autoGoal, propose]);

  const approve = useCallback(async () => {
    if (!pending || pending.kind !== "tool") return;
    setError(null);
    setBusy("executing");
    append({
      kind: "approved",
      text: pending.proposal.summary,
      call: { name: pending.proposal.toolName, argsJson: JSON.stringify(pending.proposal.args, null, 2) },
    });
    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers() },
        body: JSON.stringify({ action: "execute", approval: pending.token }),
      });
      const data = await response.json();
      if (!response.ok) {
        append({ kind: "note", text: data.error ?? `Execution was refused (HTTP ${response.status}). Nothing ran.` });
        setError(data.error ?? null);
      } else {
        const text = data.resultText?.trim()
          ? data.resultText
          : data.error
            ? `The tool reported an error: ${data.error}`
            : "(the tool returned no text)";
        append({ kind: "result", text: `${pending.proposal.toolName} ${data.ok ? "succeeded" : "failed"} in ${data.ms ?? "?"} ms.\n${text}`.slice(0, 6000) });
      }
    } catch {
      append({ kind: "note", text: "The execution request never reached the server. Treat the step as not run." });
    } finally {
      setPending(null);
      setBusy(null);
    }
  }, [pending, headers, append]);

  const reject = useCallback(() => {
    if (!pending) return;
    append({
      kind: "rejected",
      text:
        pending.kind === "tool"
          ? `Rejected: ${pending.proposal.summary}`
          : `Skipped the question: ${pending.proposal.summary}`,
      ...(pending.kind === "tool"
        ? { call: { name: pending.proposal.toolName, argsJson: JSON.stringify(pending.proposal.args, null, 2) } }
        : {}),
    });
    setPending(null);
  }, [pending, append]);

  const sendAnswer = useCallback(() => {
    if (!pending || pending.kind !== "ask_user") return;
    const text = answer.trim();
    if (!text) return;
    append({ kind: "answer", text });
    setAnswer("");
    setPending(null);
  }, [pending, answer, append]);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setGoal("");
    setEntries([]);
    setStep(0);
    setPending(null);
    setBusy(null);
    setError(null);
    setDone(false);
    setAnswer("");
  }, []);

  const saveKey = useCallback(() => {
    const key = keyDraft.trim();
    setStoredKey(key);
    try {
      if (key) window.localStorage.setItem(COMPOSIO_STORAGE, key);
      else window.localStorage.removeItem(COMPOSIO_STORAGE);
    } catch {
      // Private mode: the key works for this tab from state alone.
    }
    setKeyDraft("");
    setError(null);
  }, [keyDraft]);

  const budgetLeft = AGENT_MAX_STEPS - step;
  const statusLine = useMemo(() => {
    const bits: string[] = [];
    bits.push(serverModel === null ? "model: not checked" : serverModel === "configured" ? "model: configured" : "model: none — add a key in Settings");
    bits.push(storedKey ? `composio: your key (${maskKey(storedKey)})` : serverComposio ? "composio: deployment key" : "composio: no key");
    return bits.join(" · ");
  }, [serverModel, serverComposio, storedKey]);

  return (
    <section
      aria-label="Act activity"
      className="w-full overflow-hidden rounded-[0.875rem] border border-[var(--to-border-strong)] bg-[var(--to-surface)]"
    >
      <header className="flex items-start gap-[0.75rem] border-b border-[var(--to-border)] px-[1rem] py-[0.875rem]">
        <span className="mt-[0.125rem] flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--to-surface-2)] text-ink-2">
          <Bot aria-hidden className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-[0.5rem] gap-y-[0.125rem]">
            <h2 className="text-[0.9375rem] font-medium leading-[1.3] text-foreground">Act</h2>
            <span className="rounded-[var(--to-radius-pill)] border border-[var(--to-border)] px-[0.4375rem] py-[0.0625rem] text-[0.625rem] text-ink-3">
              connected apps
            </span>
            <span className="lb-mono ml-auto shrink-0 text-[0.6875rem] text-ink-3">
              step {step} of {AGENT_MAX_STEPS}
            </span>
          </div>
          <p className="mt-[0.25rem] text-[0.8125rem] leading-[1.5] text-ink-3">
            One proposed call at a time. Nothing runs until you approve the exact
            arguments shown — up to {AGENT_MAX_STEPS} proposals for this goal.
          </p>
          <p className="lb-mono mt-[0.375rem] truncate text-[0.6875rem] text-ink-3" title={statusLine}>
            {statusLine}
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-[0.75rem] px-[1rem] py-[0.875rem]">
        {goal.trim() && (
          <div className="rounded-[0.5rem] bg-[var(--to-surface-2)] px-[0.75rem] py-[0.5rem]">
            <span className="lb-label block text-[0.625rem] text-ink-3">Goal</span>
            <p className="mt-[0.125rem] whitespace-pre-wrap text-[0.875rem] leading-[1.5] text-foreground">
              {goal}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-[0.5rem]">
          <Button
            onClick={() => void propose()}
            disabled={busy !== null || pending !== null || done || budgetLeft <= 0 || !goal.trim()}
          >
            {busy === "proposing" ? <Loader2 aria-hidden className="animate-spin" /> : <Play aria-hidden />}
            {step === 0 ? "Propose first step" : "Propose next step"}
          </Button>
          {busy === "proposing" && (
            <Button variant="outline" onClick={() => abortRef.current?.abort()}>
              <Square aria-hidden />
              Stop waiting
            </Button>
          )}
          {(entries.length > 0 || step > 0) && (
            <Button
              variant="ghost"
              onClick={reset}
              disabled={busy === "executing"}
              title="Clears this run. Type the next instruction in the composer below."
            >
              <RotateCcw aria-hidden />
              Reset run
            </Button>
          )}
          <span className="text-[0.75rem] text-ink-3">
            {goal.trim()
              ? "Approval is signed for the exact arguments shown — what you read is what runs."
              : "Type an instruction in the composer to start a run."}
          </span>
        </div>

        {pending?.kind === "tool" && (
          <div className="flex flex-col gap-[0.5rem] rounded-[0.625rem] border border-[var(--to-border-strong)] bg-[var(--to-bg)] px-[0.875rem] py-[0.75rem]">
            <div className="flex flex-wrap items-center gap-[0.5rem]">
              <p className="text-[0.875rem] font-medium text-foreground">Approve this call?</p>
              <span className="lb-mono truncate rounded-[0.375rem] bg-[var(--to-surface-2)] px-[0.4375rem] py-[0.125rem] text-[0.6875rem] text-ink-2">
                {pending.proposal.toolName}
              </span>
            </div>
            <p className="text-[0.8125rem] leading-[1.55] text-ink-2">{pending.proposal.summary}</p>
            <p className="text-[0.75rem] leading-[1.5] text-ink-3">{pending.proposal.thought}</p>
            <details open>
              <summary className="cursor-pointer text-[0.75rem] font-medium text-ink-2 hover:text-foreground">
                Exact arguments — approval runs only this
              </summary>
              <pre className="mt-[0.375rem] max-h-[14rem] overflow-auto whitespace-pre-wrap break-words rounded-[0.375rem] border border-[var(--to-border)] bg-[var(--to-surface-2)] px-[0.625rem] py-[0.5rem] text-[0.6875rem] leading-[1.5]">
                {JSON.stringify(pending.proposal.args, null, 2)}
              </pre>
            </details>
            <div className="flex flex-wrap items-center gap-[0.5rem]">
              <Button onClick={approve} disabled={busy !== null}>
                {busy === "executing" ? <Loader2 aria-hidden className="animate-spin" /> : <Check aria-hidden />}
                Approve and run
              </Button>
              <Button variant="outline" onClick={reject} disabled={busy !== null}>
                <X aria-hidden />
                Reject
              </Button>
              <span className="text-[0.6875rem] text-ink-3">
                Expires in 10 minutes. Rejecting goes back to the planner.
              </span>
            </div>
          </div>
        )}

        {pending?.kind === "ask_user" && (
          <div className="flex flex-col gap-[0.5rem] rounded-[0.625rem] border border-[var(--to-border)] bg-[var(--to-bg)] px-[0.875rem] py-[0.75rem]">
            <p className="text-[0.875rem] font-medium text-foreground">The agent is asking</p>
            <p className="text-[0.8125rem] leading-[1.55] text-ink-2">{pending.proposal.summary}</p>
            <Textarea
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              placeholder="Your answer — it goes into the transcript verbatim"
              rows={2}
            />
            <div className="flex flex-wrap items-center gap-[0.5rem]">
              <Button onClick={sendAnswer} disabled={!answer.trim()}>
                <Check aria-hidden />
                Answer
              </Button>
              <Button variant="outline" onClick={reject}>
                <X aria-hidden />
                Skip question
              </Button>
            </div>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-[0.5rem] border border-[var(--to-danger)] px-[0.75rem] py-[0.625rem] text-[0.8125rem] leading-[1.55] text-[var(--to-danger)]"
          >
            {error}
          </p>
        )}

        {entries.length > 0 && (
          <div className="flex flex-col gap-[0.5rem]">
            <div className="flex items-center justify-between">
              <h3 className="lb-label text-[0.6875rem] text-ink-3">Activity</h3>
              <span className="text-[0.6875rem] text-ink-3">
                {entries.length} {entries.length === 1 ? "entry" : "entries"}
              </span>
            </div>
            <ol className="flex flex-col">
              {entries.map((entry, index) => (
                <li key={index} className="relative flex gap-[0.625rem] pb-[0.875rem] last:pb-0">
                  {index < entries.length - 1 && (
                    <span
                      aria-hidden
                      className="absolute bottom-0 left-[0.4375rem] top-[1.25rem] w-px bg-[var(--to-border)]"
                    />
                  )}
                  <EntryIcon kind={entry.kind} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.6875rem] text-ink-3">
                      <span className="font-medium text-ink-2">{entryLabel(entry.kind)}</span>
                      {entry.call ? (
                        <span className="lb-mono"> · {entry.call.name}</span>
                      ) : null}
                    </p>
                    <p className="mt-[0.125rem] whitespace-pre-wrap break-words text-[0.8125rem] leading-[1.55] text-ink-2">
                      {entry.text}
                    </p>
                    {entry.call && (
                      <details className="mt-[0.25rem]">
                        <summary className="cursor-pointer text-[0.75rem] text-ink-3 hover:text-foreground">
                          Arguments
                        </summary>
                        <pre className="mt-[0.25rem] max-h-[10rem] overflow-auto whitespace-pre-wrap break-words rounded-[0.375rem] border border-[var(--to-border)] bg-[var(--to-surface-2)] px-[0.625rem] py-[0.5rem] text-[0.6875rem] leading-[1.5]">
                          {entry.call.argsJson}
                        </pre>
                      </details>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            {done && (
              <p className="text-[0.75rem] text-ink-3">
                Finished. Nothing further will run without a new instruction in the composer.
              </p>
            )}
          </div>
        )}

        <details
          open={!storedKey && !serverComposio}
          className="rounded-[0.5rem] border border-[var(--to-border)]"
        >
          <summary className="flex cursor-pointer list-none items-center gap-[0.5rem] px-[0.75rem] py-[0.5rem] text-[0.8125rem] text-ink-2 hover:text-foreground">
            <KeyRound aria-hidden className="size-3.5 shrink-0 text-ink-3" />
            <span className="font-medium">Composio key</span>
            <span className="lb-mono ml-auto truncate text-[0.6875rem] text-ink-3">
              {storedKey ? maskKey(storedKey) : serverComposio ? "deployment key" : "no key"}
            </span>
          </summary>
          <div className="flex flex-col gap-[0.5rem] border-t border-[var(--to-border)] px-[0.75rem] py-[0.625rem]">
            <p className="text-[0.8125rem] leading-[1.55] text-ink-2">
              {storedKey
                ? `Running on your key (${maskKey(storedKey)}). It is kept in this browser, sent only to this site's agent route, and never stored by the server.`
                : serverComposio
                  ? "This deployment has a Composio key set, so steps run on the operator's connected apps. Paste your own ck_… key to run on yours instead — anyone who can reach this page could otherwise act on the operator's apps."
                  : "No key is in play. Paste a Composio consumer key (ck_…, from the dashboard's AI Clients setup) to run steps on your own connected apps. It stays in this browser and is used only for these requests."}
            </p>
            <div className="flex flex-wrap items-center gap-[0.5rem]">
              <div className="relative min-w-[12rem] flex-1">
                <Input
                  type={reveal ? "text" : "password"}
                  value={keyDraft}
                  onChange={(event) => setKeyDraft(event.target.value)}
                  placeholder="ck_…"
                  autoComplete="off"
                  className="pr-[2.25rem]"
                />
                <button
                  type="button"
                  aria-label={reveal ? "Hide key" : "Show key"}
                  title={reveal ? "Hide key" : "Show key"}
                  onClick={() => setReveal((value) => !value)}
                  className="absolute right-[0.375rem] top-1/2 -translate-y-1/2 rounded-[0.25rem] p-[0.125rem] text-ink-3 hover:text-foreground"
                >
                  {reveal ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
                </button>
              </div>
              <Button variant="outline" onClick={saveKey} disabled={!keyDraft.trim() && !storedKey}>
                {storedKey ? "Replace key" : "Use this key"}
              </Button>
              {storedKey && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setStoredKey("");
                    try {
                      window.localStorage.removeItem(COMPOSIO_STORAGE);
                    } catch {
                      // State already cleared; storage was the only copy.
                    }
                  }}
                >
                  Clear
                </Button>
              )}
            </div>
            <p className="text-[0.6875rem] leading-[1.55] text-ink-3">
              The model key is separate and comes from Settings (or the deployment).
              Tool results here are data from your apps — they never become evidence
              for a Load-Bearing claim.
            </p>
          </div>
        </details>
      </div>
    </section>
  );
}

function entryLabel(kind: string): string {
  switch (kind) {
    case "proposal":
      return "Proposed";
    case "approved":
      return "Approved";
    case "result":
      return "Result";
    case "rejected":
      return "Rejected";
    case "answer":
      return "Your answer";
    case "finish":
      return "Finished";
    default:
      return "Note";
  }
}

/** The dot on the activity timeline, coloured by what kind of step it was. */
function EntryIcon({ kind }: { kind: string }) {
  const tone =
    kind === "result" || kind === "finish" || kind === "approved"
      ? "border-[var(--to-success)] text-[var(--to-success)]"
      : kind === "rejected"
        ? "border-[var(--to-danger)] text-[var(--to-danger)]"
        : "border-[var(--to-border-strong)] text-ink-3";
  return (
    <span
      aria-hidden
      className={`z-10 mt-[0.125rem] flex size-[0.9375rem] shrink-0 items-center justify-center rounded-full border bg-[var(--to-surface)] ${tone}`}
    >
      {kind === "approved" ? (
        <Check className="size-2.5" />
      ) : kind === "result" || kind === "finish" ? (
        <CircleCheck className="size-2.5" />
      ) : kind === "rejected" ? (
        <X className="size-2.5" />
      ) : kind === "answer" || kind === "note" ? (
        <Info className="size-2.5" />
      ) : (
        <Bot className="size-2.5" />
      )}
    </span>
  );
}
