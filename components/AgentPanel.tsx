"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  Check,
  Eye,
  EyeOff,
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
import { Card, CardTitle } from "@/components/rail/panels";
import { AGENT_MAX_STEPS } from "@/lib/composio";
import type { AgentProposal, AgentTranscriptEntry } from "@/lib/agent";
import { maskKey, llmHeaders, readSettings } from "@/lib/byok";

/**
 * Act: the harness panel, inside the workspace.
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
    <div className="mx-auto flex w-full max-w-[38rem] flex-col px-[1rem] pb-[3rem] pt-[1rem]">
      <header className="mb-[1rem] flex flex-col gap-[0.1875rem]">
        <h2 className="lb-serif text-[1.375rem] leading-[1.1] text-foreground">Act</h2>
        <p className="text-[0.8125rem] leading-[1.5] text-ink-3">
          A bounded harness over your connected apps. The model proposes one step at a
          time, you approve the exact call, and only then does it run — up to{" "}
          {AGENT_MAX_STEPS} proposals per goal, every one of them in the transcript below. You arrive here by typing the instruction in the composer — like every other message, with no button of its own.
        </p>
        <p className="text-[0.6875rem] text-ink-3">{statusLine}</p>
      </header>

      <div className="flex flex-col gap-[0.75rem]">
        {/* ---- goal ------------------------------------------------------ */}
        <Card>
          <CardTitle title="Goal">
            <span className="shrink-0 text-[0.6875rem] text-ink-3">
              step {step} of {AGENT_MAX_STEPS}
            </span>
          </CardTitle>
          <div className="flex flex-col gap-[0.5rem] px-[0.75rem] py-[0.625rem]">
            <Textarea
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
              placeholder="Send the standup summary to #general, then pin it"
              rows={3}
              disabled={busy !== null || pending !== null}
            />
            <div className="flex items-center gap-[0.5rem]">
              <Button onClick={() => void propose()} disabled={busy !== null || pending !== null || done || budgetLeft <= 0}>
                {busy === "proposing" ? <Loader2 aria-hidden className="animate-spin" /> : <Play aria-hidden />}
                {step === 0 ? "Propose first step" : "Propose next step"}
              </Button>
              {(entries.length > 0 || step > 0) && (
                <Button variant="ghost" onClick={reset} disabled={busy === "executing"}>
                  <RotateCcw aria-hidden />
                  New goal
                </Button>
              )}
              {busy === "proposing" && (
                <Button
                  variant="ghost"
                  onClick={() => abortRef.current?.abort()}
                >
                  <Square aria-hidden />
                  Stop waiting
                </Button>
              )}
            </div>
            <p className="text-[0.6875rem] leading-[1.55] text-ink-3">
              Proposing spends one model call against its live tool schemas. Executing
              spends nothing until you approve below — and approval is signed by the
              server for the exact arguments shown, so what you read is what runs.
            </p>
          </div>
        </Card>

        {/* ---- approval ---------------------------------------------------- */}
        {pending?.kind === "tool" && (
          <Card>
            <CardTitle title="Approve this call?">
              <span className="shrink-0 text-[0.6875rem] text-ink-3">step {step} of {AGENT_MAX_STEPS}</span>
            </CardTitle>
            <div className="flex flex-col gap-[0.5rem] px-[0.75rem] py-[0.625rem]">
              <p className="text-[0.8125rem] leading-[1.55] text-ink-2">{pending.proposal.summary}</p>
              <p className="text-[0.6875rem] text-ink-3">
                {pending.proposal.thought}
              </p>
              <p className="text-[0.75rem] text-ink-2">
                Runs <span className="font-medium">{pending.proposal.toolName}</span> on the
                Composio account behind the key in use.
              </p>
              <pre className="max-h-[14rem] overflow-auto whitespace-pre-wrap break-words rounded-[0.375rem] border border-[var(--to-border)] bg-[var(--to-surface-2)] px-[0.625rem] py-[0.5rem] text-[0.6875rem] leading-[1.5]">
                {JSON.stringify(pending.proposal.args, null, 2)}
              </pre>
              <div className="flex items-center gap-[0.5rem]">
                <Button onClick={approve} disabled={busy !== null}>
                  {busy === "executing" ? <Loader2 aria-hidden className="animate-spin" /> : <Check aria-hidden />}
                  Approve and run
                </Button>
                <Button variant="outline" onClick={reject} disabled={busy !== null}>
                  <X aria-hidden />
                  Reject
                </Button>
              </div>
              <p className="text-[0.6875rem] leading-[1.55] text-ink-3">
                Approval expires in 10 minutes. Rejecting sends the refusal back to the
                planner with the next proposal.
              </p>
            </div>
          </Card>
        )}

        {pending?.kind === "ask_user" && (
          <Card>
            <CardTitle title="The agent is asking" />
            <div className="flex flex-col gap-[0.5rem] px-[0.75rem] py-[0.625rem]">
              <p className="text-[0.8125rem] leading-[1.55] text-ink-2">{pending.proposal.summary}</p>
              <Textarea
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                placeholder="Your answer — it goes into the transcript verbatim"
                rows={2}
              />
              <div className="flex items-center gap-[0.5rem]">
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
          </Card>
        )}

        {error && (
          <p role="alert" className="rounded-[0.5rem] border border-[var(--to-border)] px-[0.75rem] py-[0.625rem] text-[0.8125rem] leading-[1.55] text-ink-2">
            {error}
          </p>
        )}

        {/* ---- transcript -------------------------------------------------- */}
        {entries.length > 0 && (
          <Card>
            <CardTitle title="Transcript">
              <span className="shrink-0 text-[0.6875rem] text-ink-3">{entries.length} entries</span>
            </CardTitle>
            <ol className="flex flex-col gap-[0.625rem] px-[0.75rem] py-[0.625rem]">
              {entries.map((entry, index) => (
                <li key={index} className="flex flex-col gap-[0.25rem]">
                  <span className="text-[0.625rem] uppercase tracking-wide text-ink-3">
                    {entry.kind}
                    {entry.call ? ` · ${entry.call.name}` : ""}
                  </span>
                  <p className="whitespace-pre-wrap break-words text-[0.8125rem] leading-[1.55] text-ink-2">
                    {entry.text}
                  </p>
                  {entry.call && (
                    <pre className="max-h-[10rem] overflow-auto whitespace-pre-wrap break-words rounded-[0.375rem] border border-[var(--to-border)] bg-[var(--to-surface-2)] px-[0.625rem] py-[0.5rem] text-[0.6875rem] leading-[1.5]">
                      {entry.call.argsJson}
                    </pre>
                  )}
                </li>
              ))}
              {done && (
                <li className="flex items-center gap-[0.375rem] text-[0.8125rem] text-ink-2">
                  <Bot aria-hidden className="size-4 text-ink-3" />
                  Finished. Nothing further will run without a new goal.
                </li>
              )}
            </ol>
          </Card>
        )}

        {/* ---- composio key -------------------------------------------------- */}
        <Card>
          <CardTitle title="Composio key">
            <KeyRound aria-hidden className="size-3.5 text-ink-3" />
          </CardTitle>
          <div className="flex flex-col gap-[0.5rem] px-[0.75rem] py-[0.625rem]">
            <p className="text-[0.8125rem] leading-[1.55] text-ink-2">
              {storedKey
                ? `Running on your key (${maskKey(storedKey)}). It is kept in this browser, sent only to this site's agent route, and never stored by the server.`
                : serverComposio
                  ? "This deployment has a Composio key set, so steps run on the operator's connected apps. Paste your own ck_… key to run on yours instead — anyone who can reach this page could otherwise act on the operator's apps."
                  : "No key is in play. Paste a Composio consumer key (ck_…, from the dashboard's AI Clients setup) to run steps on your own connected apps. It stays in this browser and is used only for these requests."}
            </p>
            <div className="flex items-center gap-[0.5rem]">
              <div className="relative flex-1">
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
        </Card>
      </div>
    </div>
  );
}
