"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TopBar } from "@/components/TopBar";

import { resourceFromAnalysis } from "@/lib/resources";

import { toast } from "@/components/ui/toaster";
import { Composer } from "@/components/Composer";
import { assignKeys } from "@/lib/diff";
import type { ReasonStep } from "@/lib/reasoning";
import { planForRun, previousRun, readPlans, recordRun, writePlans, type Plan } from "@/lib/plans";
import { ThreadWorkspace } from "@/components/ThreadWorkspace";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarControls } from "@/components/sidebar-controls";
import { MobileBar } from "@/components/MobileBar";
import { WorkspaceRail } from "@/components/rail/WorkspaceRail";
import { SessionSearch } from "@/components/rail/SessionSearch";
import { Button } from "@/components/ui/button";
import { DEFAULT_EFFORT, type Effort } from "@/lib/effort";
import { guessIntent } from "@/lib/intent";
import {
  EMPTY_SETTINGS,
  llmHeaders,
  readSettings,
  type LlmSettings,
} from "@/lib/byok";
import { BeamToggle } from "@/components/BeamToggle";
import type { PendingAttachment } from "@/lib/read-files";
import { type ChatImage, parseChatImages, shrinkBase64 } from "@/lib/images";
import type { ChatDocument } from "@/lib/documents";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import type { Analysis } from "@/lib/schema";
import {
  branchWorkspace,
  createWorkspace,
  exportWorkspacesText,
  promoteBranch,
  hydrateWorkspaceState,
  nameFromPlan,
  NEW_CHAT_TITLE,
  newChatTarget,
  titleOf,
  newId,
  readCurrentId,
  readWorkspacesResult,
  writeCurrentId,
  writeWorkspaces,
  type Message,
  type MessageFile,
  type Workspace,
  type WorkspaceReadIssue,
  type WriteFailure,
} from "@/lib/workspace";

const LS_ANALYSES = "load-bearing:analyses";

/** The pipeline's stage ids, said in the words a reader would use. */
const STAGE_LABEL: Record<string, string> = {
  extract: "reading the plan",
  premortem: "looking for what nobody wrote down",
  score: "scoring on impact × uncertainty",
  evidence: "checking what can be checked",
  tests: "designing the cheapest tests",
};

/** The reports a workspace has produced, in the order they were produced. */
function reportsOf(workspace: Workspace, analyses: Record<string, Analysis>): Analysis[] {
  return workspace.messages
    .map((m) => (m.analysisId ? analyses[m.analysisId] : undefined))
    .filter((a): a is Analysis => Boolean(a));
}
const LS_RAIL = "load-bearing:rail-open";
const LS_THINKING = "load-bearing:thinking";

/**
 * The application shell: workspaces on the left, one thread in the middle.
 *
 * What used to be a single report page is now the first turn of a thread. The
 * plan you paste, the report it produced, and the questions you asked about it
 * all stay in one place, per workspace — so "the work" is a thing you return to
 * rather than a result you navigate away from.
 */
export default function Home() {
  // Seeded optimistically so the rail always has a workspace in it. The values
  // are replaced from storage in the effect below; ids are stable enough for
  // that to be a no-op when hydration agrees.
  const [workspaces, setWorkspaces] = useState<Workspace[]>(() => [createWorkspace()]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [analyses, setAnalyses] = useState<Record<string, Analysis>>({});
  const [plans, setPlans] = useState<Plan[]>([]);
  const [busy, setBusy] = useState(false);
  const [, setMode] = useState<"demo" | "live" | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [workspaceReadIssue, setWorkspaceReadIssue] = useState<WorkspaceReadIssue | null>(null);
  // Keep workspace writes disabled until hydration confirms the stored list is
  // readable. In particular, an invalid record must not be replaced by edits
  // to the temporary in-memory workspace used to keep the canvas usable.
  const workspaceWritesAllowed = useRef(false);
  /**
   * The latest workspace list, readable synchronously. Writes are computed from
   * this and never run inside a state updater, so each change is persisted once
   * and the save outcome is known to the caller.
   */
  const workspacesRef = useRef<Workspace[]>([]);
  /** Set when the browser refused the last save. The tab still works; the data is not durable. */
  const [writeFailure, setWriteFailure] = useState<WriteFailure | null>(null);
  /** The session history and workspace panels collapse independently. */
  const [leftOpen, setLeftOpen] = useState(true);
  /** Below `xl` the panel is a drawer: starts closed, and is not remembered. */
  /** Files mid-read at send time, drawn above the composer until their text lands. */
  const [pendingFiles, setPendingFiles] = useState<PendingAttachment[] | null>(null);
  const [thinking, setThinking] = useState<Effort>(DEFAULT_EFFORT);
  /** The visitor's own model key, if they brought one. */
  const [llm, setLlm] = useState<LlmSettings>(EMPTY_SETTINGS);

  const [stage, setStage] = useState<string | null>(null);
  /**
   * The steps arriving from the run in progress.
   *
   * This is the only place the reasoning exists while it is happening. When the
   * run finishes the steps move onto the message, so a report reread tomorrow
   * still has its thinking behind it, and the live copy is cleared so two runs
   * cannot show each other's steps.
   */
  const [reasoning, setReasoning] = useState<ReasonStep[]>([]);
  /**
   * The same steps, readable synchronously.
   *
   * The run's last act is to append the report message inside a state updater,
   * and by then `reasoning` in this closure is the value from the render that
   * started the run — empty. The message would then be saved with no thinking
   * behind it, which is exactly the thing the panel is for. The ref is written
   * alongside the state so the message gets the steps that actually arrived.
   */
  const reasoningRef = useRef<ReasonStep[]>([]);
  /** A plan the page puts in the composer — from an example chip. */
  const [draftPlan, setDraftPlan] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  // ---- load once, from the browser ----
  useEffect(() => {
    try {
      const stored = localStorage.getItem(LS_ANALYSES);
      if (stored) setAnalyses(JSON.parse(stored) as Record<string, Analysis>);
      setLeftOpen(localStorage.getItem(LS_RAIL) !== "0");
      setLlm(readSettings());
      const savedThinking = localStorage.getItem(LS_THINKING);
      if (savedThinking === "quick" || savedThinking === "think" || savedThinking === "deep") {
        setThinking(savedThinking);
      }
      setPlans(readPlans());
    } catch {
      // A corrupt cache is not worth a dialog.
    }

    const readResult = readWorkspacesResult();
    let savedCurrentId: string | null = null;
    try {
      savedCurrentId = readCurrentId();
    } catch {
      // The first loaded workspace is the safe fallback when storage is unavailable.
    }

    const initial = hydrateWorkspaceState(readResult, savedCurrentId);
    workspaceWritesAllowed.current = initial.issue === null;
    setWorkspaceReadIssue(initial.issue);
    workspacesRef.current = initial.workspaces;
    setWorkspaces(initial.workspaces);
    setCurrentId(initial.currentId);
    if (initial.persistInitial && workspaceWritesAllowed.current) {
      const saved = writeWorkspaces(initial.workspaces);
      writeCurrentId(initial.currentId);
      setWriteFailure(saved.saved ? null : saved);
    }
    setHydrated(true);

    fetch("/api/health")
      .then((r) => r.json())
      .then((data: {
        ai?: "configured" | "demo";
        provider?: string;
        storage?: string;
      }) => {
        setMode(data.ai === "configured" ? "live" : "demo");
      })
      .catch(() => setMode(null));
  }, []);

  // Fall back to the first workspace so the first frame is the real canvas
  // rather than "Loading", which then swaps out under the user.
  const current = useMemo(
    () => workspaces.find((w) => w.id === currentId) ?? workspaces[0] ?? null,
    [workspaces, currentId]
  );

  /** Every model call carries the visitor's key when there is one. */
  const modelHeaders = useMemo(() => llmHeaders(llm), [llm]);

  // While data exists only in this tab, leaving the page would discard it. The
  // browser's own confirmation is the choice the user gets.
  useEffect(() => {
    if (!writeFailure && !workspaceReadIssue) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [writeFailure, workspaceReadIssue]);

  /** The one place workspace changes are committed: memory first, then storage. */
  const commitWorkspaces = useCallback((next: Workspace[]) => {
    workspacesRef.current = next;
    setWorkspaces(next);
    if (!workspaceWritesAllowed.current) return;
    const outcome = writeWorkspaces(next);
    setWriteFailure(outcome.saved ? null : outcome);
  }, []);

  const persist = useCallback((next: Workspace[]) => commitWorkspaces(next), [commitWorkspaces]);

  const update = useCallback(
    (id: string, change: (workspace: Workspace) => Workspace) => {
      const next = workspacesRef.current.map((w) =>
        w.id === id ? { ...change(w), updatedAt: new Date().toISOString() } : w
      );
      commitWorkspaces(next);
    },
    [commitWorkspaces]
  );

  const saveAnalyses = useCallback((next: Record<string, Analysis>) => {
    setAnalyses(next);
    try {
      // Keep the ten most recent reports; anything older is still in Supabase
      // if the user kept it.
      const entries = Object.entries(next).sort(
        (a, b) => Date.parse(b[1].createdAt) - Date.parse(a[1].createdAt)
      );
      localStorage.setItem(LS_ANALYSES, JSON.stringify(Object.fromEntries(entries.slice(0, 10))));
    } catch {
      // Quota: the thread still works for this session.
    }
  }, []);

  const append = useCallback(
    (message: Message) => {
      if (!currentId) return;
      update(currentId, (w) => ({ ...w, messages: [...w.messages, message] }));
    },
    [currentId, update]
  );

  useEffect(() => {
    if (!hydrated) return;
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [hydrated, current?.messages.length, busy]);

  // ---- analyse a plan: the pipeline, streamed into a report turn ----
  const analyze = useCallback(
    async (
      text: string,
      keep: boolean,
      options?: { planId?: string; quiet?: boolean; effort?: string; files?: MessageFile[] }
    ) => {
      if (!current) return;
      setBusy(true);
      // A re-run is the same plan again, so it does not repeat the plan text in
      // the thread: the report it produces carries the diff instead.
      if (!options?.quiet) {
        append({
          id: newId(),
          role: "user",
          text,
          at: new Date().toISOString(),
          ...(options?.files?.length ? { files: options.files } : {}),
        });
      }
      reasoningRef.current = [];
      setReasoning([]);

      try {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...modelHeaders },
          body: JSON.stringify({ text, persist: keep, ...(options?.effort ? { effort: options.effort } : {}) }),
        });

        if (!response.ok || !response.body) {
          const data = (await response.json().catch(() => ({}))) as { error?: string };
          append({
            id: newId(),
            role: "assistant",
            kind: "error",
            text: data.error ?? `The analysis failed (${response.status}).`,
            at: new Date().toISOString(),
          });
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let done: Analysis | null = null;
        let donePasses: { stage: string; ms: number }[] | undefined;

        while (true) {
          const { value, done: finished } = await reader.read();
          if (finished) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";
          for (const frame of frames) {
            const line = frame.split("\n").find((l) => l.startsWith("data: "));
            if (!line) continue;
            try {
              const event = JSON.parse(line.slice(6)) as
                | { type: "done"; analysis: Analysis; passes?: { stage: string; ms: number }[] }
                | { type: "stage"; stage: string; detail?: string }
                | { type: "reason"; pass: string; kind: ReasonStep["kind"]; text: string; ms?: number }
                | { type: "error"; message: string };
              if (event.type === "reason") {
                const next = [
                  ...reasoningRef.current,
                  { pass: event.pass, kind: event.kind, text: event.text, ms: event.ms },
                ];
                reasoningRef.current = next;
                setReasoning(next);
              }
              // The running pass goes into the composer strip, so the wait is
              // legible without a separate progress panel.
              if (event.type === "stage") setStage(STAGE_LABEL[event.stage] ?? event.stage);
              if (event.type === "done") {
                done = event.analysis;
                if (event.passes?.length) donePasses = event.passes;
              }
              if (event.type === "error") {
                append({ id: newId(), role: "assistant", kind: "error", text: event.message, at: new Date().toISOString() });
              }
            } catch {
              // A partial frame: the next read completes it.
            }
          }
        }

        if (done) {
          // Give the claims stable keys, and inherit any test result from the
          // previous run of the same plan. Re-running must never throw away
          // work the user already did.
          const plan = options?.planId
            ? plans.find((p) => p.id === options.planId)
            : plans.find((p) => p.text.trim() === text.trim());
          const lastRunId = plan?.runs[plan.runs.length - 1]?.analysisId;
          const prior = lastRunId ? analyses[lastRunId] : undefined;

          const analysis: Analysis = {
            ...done,
            planId: plan?.id,
            run: (plan?.runs.length ?? 0) + 1,
            claims: assignKeys(done.claims, prior),
          };

          const recorded = recordRun(plans, analysis, text);
          setPlans(recorded.plans);
          writePlans(recorded.plans);

          saveAnalyses({ ...analyses, [analysis.id]: analysis });
          update(current.id, (w) => ({
            ...w,
            // Only an unnamed chat takes the plan's words. A chat somebody
            // renamed keeps its name — that is the difference between naming and
            // titling, and the second must not overwrite the first.
            name: w.name === NEW_CHAT_TITLE ? nameFromPlan(text) : w.name,
            plans: [
              ...w.plans.filter((p) => p.id !== analysis.id),
              { id: analysis.id, text, at: analysis.createdAt, title: analysis.title },
            ],
            // Every report becomes a thing on the shelf, so it can be filed.
            resources: [
              ...w.resources.filter((r) => r.analysisId !== analysis.id),
              resourceFromAnalysis(analysis),
            ],
            messages: [
              ...w.messages,
              {
                id: newId(),
                role: "assistant",
                kind: "report",
                text: analysis.title,
                analysisId: analysis.id,
                reasoning: reasoningRef.current,
                at: new Date().toISOString(),
                ...(donePasses?.length ? { passes: donePasses } : {}),
              },
            ],
          }));
        }
      } catch {
        append({
          id: newId(),
          role: "assistant",
          kind: "error",
          text: "The connection dropped mid-analysis. Nothing was saved.",
          at: new Date().toISOString(),
        });
      } finally {
        setBusy(false);
        setStage(null);
      }
    },
    [analyses, append, current, plans, saveAnalyses, update]
  );

  // ---- ask about the work: read-only, answered from the workspace ----
  const ask = useCallback(
    async (
      question: string,
      effort?: string,
      files?: MessageFile[],
      images?: ChatImage[],
      documents?: ChatDocument[]
    ) => {
      if (!current) return;
      setBusy(true);
      append({
        id: newId(),
        role: "user",
        text: question,
        at: new Date().toISOString(),
        ...(files?.length ? { files } : {}),
        ...(images?.length ? { images } : {}),
      });

      // Everything this workspace has produced goes in as context, so the
      // answer can be checked against the report rather than trusted.
      const reports = reportsOf(current, analyses);

      try {
        const response = await fetch("/api/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...modelHeaders },
          body: JSON.stringify({
            question,
            ...(images?.length ? { images } : {}),
            ...(documents?.length ? { documents } : {}),
            ...(effort ? { effort } : {}),
            history: current.messages
              .filter((m) => m.kind === "answer" || m.role === "user")
              .slice(-8)
              .map((m) => ({ role: m.role, content: m.text })),
            context: reports.length
              ? {
                  title: reports[reports.length - 1].title,
                  summary: reports[reports.length - 1].summary,
                  claims: reports.flatMap((a) =>
                    a.claims.map((c) => ({
                      ref: c.ref,
                      claim: c.claim,
                      status: c.status,
                      impact: c.impact,
                      confidence: c.confidence,
                      priority: c.priority,
                      category: c.category,
                      source: c.source,
                      reasoning: c.reasoning,
                      outcome: c.outcome?.result,
                      testStop: c.test?.breaks,
                    }))
                  ),
                  notes: reports.flatMap((a) => a.notes),
                }
              : undefined,
          }),
        });

        // A non-JSON error page (a proxy 502, a platform error) must not fall
        // into the network catch below and call itself "could not reach":
        // the server was reached, it just failed. Parse leniently, then let
        // the status speak when the body has nothing to say.
        const data = (await response.json().catch(() => ({}))) as {
          answer?: string;
          error?: string;
          mode?: string;
          basis?: "workspace" | "general";
          searched?: boolean;
          sources?: { url: string; title: string }[];
          images?: unknown;
        };
        // Pictures the model made are kept in the chat, shrunk like the ones
        // people attach. Anything that is not a valid picture is dropped.
        const made = parseChatImages(data.images ?? []) ?? [];
        const madeShrunk: ChatImage[] = [];
        for (const picture of made) {
          try {
            madeShrunk.push(await shrinkBase64(picture));
          } catch {
            // A picture that cannot be re-read is left out; the words still show.
          }
        }
        const tested = reports.reduce((n, a) => n + a.claims.filter((c) => c.outcome).length, 0);
        const claims = reports.reduce((n, a) => n + a.claims.length, 0);

        append({
          id: newId(),
          role: "assistant",
          kind: data.answer ? "answer" : "error",
          basis: data.answer ? (data.basis ?? "general") : undefined,
          searched: data.answer && data.basis !== "workspace" ? data.searched === true : undefined,
          sources:
            data.answer && data.sources && data.sources.length > 0
              ? data.sources.map((s) => ({ id: s.url, title: s.title || s.url, url: s.url }))
              : undefined,
          text:
            data.answer ??
            data.error ??
            (response.ok
              ? "Research failed."
              : `The server answered with an error (HTTP ${response.status}). Your reports are untouched.`),
          ...(data.answer && madeShrunk.length > 0 ? { images: madeShrunk } : {}),
          at: new Date().toISOString(),
          lookedAt: reports.length ? { analyses: reports.length, claims, tested } : undefined,
        });
      } catch {
        append({
          id: newId(),
          role: "assistant",
          kind: "error",
          text: "Could not reach the server. Your reports are untouched.",
          at: new Date().toISOString(),
        });
      } finally {
        setBusy(false);
        setStage(null);
      }
    },
    [analyses, append, current]
  );

  /**
   * Send: one box, two destinations — appraise a plan, or answer in chat —
   *   chosen by the model.
   *
   * The composer used to make the person pick Ask or Agent before sending, using
   * a regex to guess a default. Both halves of that were the app's job. Now the
   * message goes to `/api/intent`, which is one short call with a one-word
   * answer, and whichever route it names is the one that runs.
   *
   * The classifier can fail, and when it does the send still goes through: the
   * rule-based guess is used and the run is labelled as guessed in the thread, so
   * a mis-route is visible rather than mysterious.
   */
  const send = useCallback(
    async (
      text: string,
      keep: boolean,
      effort?: string,
      files?: MessageFile[],
      images?: ChatImage[],
      documents?: ChatDocument[]
    ) => {
      if (!current) return;

      // An unnamed chat takes its name from the first substantial thing said
      // in it — a question or an instruction names it just as a plan does.
      // One-word messages ("hy") name nothing: `nameFromPlan` hands back
      // NEW_CHAT_TITLE for them, and the chat keeps its name until something
      // with words in it arrives.
      if (current.name === NEW_CHAT_TITLE) {
        const candidate = nameFromPlan(text);
        if (candidate !== NEW_CHAT_TITLE) {
          update(current.id, (w) => ({ ...w, name: w.name === NEW_CHAT_TITLE ? candidate : w.name }));
        }
      }

      // The default when the classifier cannot be reached is the same guess
      // the composer predicted with — never a hard-coded "plan", which is how
      // a greeting used to become an error turn.
      let intent: "plan" | "question" = guessIntent(text);
      let guessed = true;
      try {
        const response = await fetch("/api/intent", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...modelHeaders },
          body: JSON.stringify({ text }),
        });
        if (response.ok) {
          const data = (await response.json()) as {
            intent?: "plan" | "question";
            fallback?: boolean;
          };
          if (data.intent === "plan" || data.intent === "question") {
            intent = data.intent;
            guessed = data.fallback === true;
          }
        }
      } catch {
        // Unreachable classifier: fall through to the default and say so.
      }

      // Pictures are always a question: a plan is appraised from text alone.
      if (intent === "question" || (images?.length ?? 0) > 0) await ask(text, effort, files, images, documents);
      else await analyze(text, keep, { effort, files });

      // One line on the turn, so the routing is not invisible work. Only shown
      // when the classifier did not get to answer, which is the case worth
      // knowing about.
      if (guessed) {
        toast.message(
          intent === "question"
            ? "Answered from your workspace. Add a model key in Settings and this decides itself."
            : "Ran the five passes. Add a model key in Settings and this decides itself."
        );
      }
    },
    [analyze, ask, current]
  );

  /**
   * Send a turn again. For a question, that is the question itself; for an
   * answer, it is the question that produced it. Goes through `send`, so the
   * same routing applies as the first time.
   */
  const retryMessage = useCallback(
    (messageId: string) => {
      if (!current || busy) return;
      const messages = current.messages;
      const index = messages.findIndex((m) => m.id === messageId);
      if (index < 0) return;
      // The question this turn answers: the message itself, or the question
      // before an answer.
      let questionIndex = index;
      if (messages[index].role !== "user") {
        questionIndex = -1;
        for (let i = index - 1; i >= 0; i -= 1) {
          if (messages[i].role === "user") {
            questionIndex = i;
            break;
          }
        }
      }
      if (questionIndex < 0) return;
      const question = messages[questionIndex];
      if (!question.text.trim()) return;
      // The retry replaces the turn: the question and everything after it are
      // dropped, then the question is sent again. Otherwise the question would
      // sit in the thread twice.
      update(current.id, (w) => ({ ...w, messages: w.messages.slice(0, questionIndex) }));
      void send(question.text, true, thinking, question.files, question.images);
    },
    [busy, current, send, thinking, update]
  );

  /** Run a plan again from its latest text, without re-pasting it. */
  const rerun = useCallback(
    (planId: string) => {
      const plan = plans.find((p) => p.id === planId);
      if (!plan || busy) return;
      void analyze(plan.text, true, { planId: plan.id, quiet: true });
    },
    [analyze, busy, plans]
  );

  const recordOutcome = useCallback(
    async (analysisId: string, ref: string, outcome: "confirmed" | "broken" | "inconclusive") => {
      const analysis = analyses[analysisId];
      if (!analysis) return;

      const stamp = new Date().toISOString();
      const next: Analysis = {
        ...analysis,
        updatedAt: stamp,
        claims: analysis.claims.map((c) =>
          c.ref === ref
            ? {
                ...c,
                status: outcome === "confirmed" ? "fact" : outcome === "broken" ? "contradicted" : c.status,
                outcome: { result: outcome, at: stamp },
              }
            : c
        ),
      };
      saveAnalyses({ ...analyses, [next.id]: next });

      // Storage is the only thing that makes the result visible to whoever
      // holds the shared link, so try it and say plainly if it did not land.
      try {
        const response = await fetch("/api/analysis", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "outcome", id: analysis.id, ref, outcome }),
        });
        const data = (await response.json()) as { analysis?: Analysis };
        if (data.analysis) saveAnalyses({ ...analyses, [next.id]: next, [data.analysis.id]: data.analysis });
        else toast.message("Kept here. Storage did not take it, so the shared link will not show it.");
      } catch {
        toast.message("Kept here. Storage is unreachable, so the shared link will not show it.");
      }
    },
    [analyses, saveAnalyses]
  );

  const deleteReport = useCallback(
    (analysisId: string) => {
      // A branch shares its reports with the chat it came from. Removing a
      // report here only takes it out of this chat while another chat still
      // uses it, so deleting in one branch never deletes it from a sibling.
      const sharedElsewhere = workspaces.some(
        (w) => w.id !== currentId && w.messages.some((m) => m.analysisId === analysisId)
      );
      if (!sharedElsewhere) {
        const next = { ...analyses };
        delete next[analysisId];
        saveAnalyses(next);
        // Ask storage to drop it too; a 404 just means it was never stored.
        void fetch(`/api/analysis?id=${encodeURIComponent(analysisId)}`, { method: "DELETE" }).catch(() => undefined);
      }
      if (currentId) {
        update(currentId, (w) => ({
          ...w,
          messages: w.messages.filter((m) => m.analysisId !== analysisId),
          plans: w.plans.filter((p) => p.id !== analysisId),
        }));
      }
      toast.success(
        sharedElsewhere ? "Report removed from this chat. It stays in the chat it was shared with." : "Report removed from this workspace."
      );
    },
    [analyses, currentId, saveAnalyses, update, workspaces]
  );

  const select = useCallback((id: string) => {
    setCurrentId(id);
    writeCurrentId(id);
  }, []);

  /**
   * One chat, one workspace.
   *
   * A new chat is not a new view of the same data — it is a new workspace with
   * its own messages, plans, reports and folders. That is what makes "each chat
   * has its own workspace" true rather than a label: there is no shared shelf
   * for evidence to land on, so two chats about two plans cannot cross.
   */
  const create = useCallback(() => {
    /*
     * Pressing New chat twice does not make two chats.
     *
     * A blank chat is not a thing you can have two of — there is nothing in
     * either to tell them apart, and a list of "New chat, New chat, New chat" is
     * exactly the filing cabinet this interface is getting away from. So if the
     * chat on screen is still blank, New chat brings you back to it. The moment
     * anything lands in it, pressing New chat makes a genuinely new one.
     */
    const { workspace, reused } = newChatTarget(workspaces);
    if (reused) {
      setCurrentId(workspace.id);
      writeCurrentId(workspace.id);
      setDraftPlan("");
      setLeftOpen(true);
      return;
    }

    persist([...workspaces, workspace]);
    setCurrentId(workspace.id);
    writeCurrentId(workspace.id);
    setDraftPlan("");
    // A new chat is a new thread, and the list it lands in has to be visible for
    // that to be legible: showing where it went is the whole feedback.
    setLeftOpen(true);
  }, [persist, workspaces]);

  /** Branch the open chat at one message. The original is left as it was. */
  const branchFrom = useCallback(
    (messageId: string) => {
      if (!current) return;
      const rootId = current.parentId ?? current.id;
      const root = workspaces.find((w) => w.id === rootId) ?? current;
      const number = workspaces.filter((w) => w.parentId === rootId).length + 1;
      const branch = branchWorkspace(current, messageId, {
        id: newId(),
        name: `${root.name} · branch ${number}`,
        now: new Date().toISOString(),
      });
      if (!branch) return;
      persist([...workspaces, branch]);
      select(branch.id);
      setDraftPlan("");
      toast.success("Branch created. The original chat is unchanged.");
    },
    [current, persist, select, workspaces]
  );

  /** Make a branch the main chat; the main chat and the other branches are archived under it. */
  const promote = useCallback(
    (id: string) => {
      persist(promoteBranch(workspaces, id, new Date().toISOString()));
      select(id);
      toast.success("Made the main chat. The others are archived, and you can restore them from search.");
    },
    [persist, select, workspaces]
  );

  const remove = useCallback(
    (id: string) => {
      const next = workspaces.filter((w) => w.id !== id);
      const list = next.length ? next : [createWorkspace()];
      persist(list);
      if (id === currentId) select(list[0].id);
    },
    [currentId, persist, select, workspaces]
  );

  const renameSession = useCallback(
    (id: string, name: string) => update(id, (workspace) => ({ ...workspace, name })),
    [update]
  );

  const archiveSession = useCallback(
    (id: string) => update(id, (workspace) => ({ ...workspace, archivedAt: new Date().toISOString() })),
    [update]
  );

  const restoreSession = useCallback(
    (id: string) => update(id, (workspace) => ({ ...workspace, archivedAt: undefined })),
    [update]
  );

  /** Save a text file the browser can keep; the same mechanism the report export uses. */
  const downloadText = useCallback((filename: string, text: string) => {
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const stamp = () => new Date().toISOString().replace(/[:.]/g, "-");

  /** Unreadable stored data: the original value is exported byte for byte. */
  const exportOriginalStorage = useCallback(() => {
    if (workspaceReadIssue?.kind !== "invalid") return;
    downloadText(`load-bearing-workspaces-original-${stamp()}.json`, workspaceReadIssue.raw);
    toast.message("Original saved data exported. It has not been changed in this browser.");
  }, [downloadText, workspaceReadIssue]);

  /** A failed save: export what this tab holds, since storage does not have it. */
  const exportUnsavedWorkspaces = useCallback(() => {
    downloadText(
      `load-bearing-workspaces-unsaved-${stamp()}.json`,
      exportWorkspacesText(workspacesRef.current)
    );
    toast.message("Unsaved workspaces exported.");
  }, [downloadText]);

  /** Try the save again with what this tab holds. */
  const retryWorkspaceWrite = useCallback(() => {
    const outcome = writeWorkspaces(workspacesRef.current);
    writeCurrentId(currentId ?? workspacesRef.current[0]?.id ?? "");
    setWriteFailure(outcome.saved ? null : outcome);
    if (outcome.saved) toast.success("Workspaces saved in this browser.");
    else toast.error("Browser storage still refused the save.");
  }, [currentId]);

  /**
   * Read the stored data again. If it is readable now, the stored list becomes
   * the source of truth and any chat started in this tab is kept alongside it.
   */
  const retryWorkspaceRead = useCallback(() => {
    const result = readWorkspacesResult();
    if (result.kind === "invalid" || result.kind === "unavailable") {
      setWorkspaceReadIssue(result);
      toast.error(
        result.kind === "invalid"
          ? "The saved data still cannot be read. Nothing was changed."
          : "Browser storage is still unavailable."
      );
      return;
    }

    const stored = result.kind === "ok" ? result.workspaces : [];
    // Keep anything this tab has touched, and the workspace on screen: a send
    // in flight still targets it, and dropping it would lose the turn.
    const started = workspacesRef.current.filter(
      (w) =>
        w.messages.length > 0 ||
        w.plans.length > 0 ||
        w.archivedAt !== undefined ||
        w.id === currentId
    );
    const list = [...stored, ...started];
    const next = list.length > 0 ? list : [createWorkspace()];
    const savedId = readCurrentId();
    const selected =
      started.at(-1)?.id ??
      (savedId && next.some((w) => w.id === savedId) ? savedId : next[0].id);

    workspaceWritesAllowed.current = true;
    setWorkspaceReadIssue(null);
    setCurrentId(selected);
    commitWorkspaces(next);
    writeCurrentId(selected);
    toast.success("Saved workspaces loaded.");
  }, [commitWorkspaces, currentId]);

  const prevOf = useCallback(
    (analysisId: string) => previousRun(planForRun(plans, analysisId), analyses, analysisId),
    [analyses, plans]
  );

  const planOf = useCallback(
    (analysisId: string) => planForRun(plans, analysisId)?.id,
    [plans]
  );

  // Workspace tabs below read only from this session's saved reports and resources.

  const rename = useCallback(
    (name: string) => {
      if (!currentId) return;
      update(currentId, (w) => ({ ...w, name }));
    },
    [currentId, update]
  );

  const chooseThinking = useCallback((effort: Effort) => {
    setThinking(effort);
    try {
      localStorage.setItem(LS_THINKING, effort);
    } catch {
      // A preference that cannot be saved is still a preference for this tab.
    }
  }, []);

  /**
   * Show or hide the one panel there is.
   *
   * There used to be two, and this function used to mean "fold both". With the
   * right column gone it means the left one, which is now the only layout
   * decision on the page: the chat list is either there or it is not.
   */
  const setChatsOpen = useCallback((open: boolean) => {
    setLeftOpen(open);
    try {
      localStorage.setItem(LS_RAIL, open ? "1" : "0");
    } catch {
      // Not worth reporting.
    }
  }, []);



  const threaded = Boolean(current && current.messages.length > 0);

  // What the top bar says: `New chat` while it is one, the chat's name after.
  const currentTitle = current ? titleOf(current) : NEW_CHAT_TITLE;

  const composer = (
    <Composer
      onSend={(text, keep, effort, files, images, documents) =>
        send(text, keep, effort ?? thinking, files, images, documents)
      }
      busy={busy}
      stage={stage}
      draft={draftPlan}
      thinking={thinking}
      onThinking={chooseThinking}
      onAttachProgress={setPendingFiles}
      pendingFiles={pendingFiles}
    />
  );

  const sessionItems = workspaces.map((w) => ({
    workspace: w,
    title: titleOf(w),
    reports: reportsOf(w, analyses).length,
    messages: w.messages.length,
  }));

  return (
    <SidebarProvider open={leftOpen} onOpenChange={setChatsOpen} className="relative min-h-dvh">
      <AppSidebar
        onCreate={() => {
          create();
        }}
        search={
          <SessionSearch
            workspaces={sessionItems}
            currentId={currentId}
            onSelect={(id) => {
              select(id);
            }}
            onDelete={remove}
            onRename={renameSession}
            onArchive={archiveSession}
            onRestore={restoreSession}
            onPromote={promote}
          />
        }
        chats={
          <WorkspaceRail
            workspaces={sessionItems}
            currentId={currentId}
            onSelect={(id) => {
              select(id);
            }}
            onDelete={remove}
            onRename={renameSession}
            onArchive={archiveSession}
            onRestore={restoreSession}
            onPromote={promote}
          />
        }
      />

      <SidebarControls>
        {(chats) => (
          <>
      {/* ---- the thread --------------------------------------------------- */}
      <div className="flex min-w-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        {threaded ? (
          <TopBar
            name={currentTitle}
            chatsOpen={chats.isOpen}
            onToggleChats={chats.toggle}
            onRename={rename}
          />
        ) : (
          /* A new workspace keeps the bare canvas: the question and the box. */
          <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-[0.375rem] px-[0.75rem] py-[0.625rem]">
            {/* Only while collapsed: open, the sidebar's own header has the brand. */}
            {!chats.isOpen ? (
              <span className="pointer-events-auto">
                <SidebarTrigger />
              </span>
            ) : (
              <span />
            )}
            <span className="pointer-events-auto ml-auto flex items-center gap-1">
              <BeamToggle />
            </span>
          </div>
        )}

        <main
          className={`mx-auto flex w-full max-w-[720px] flex-1 flex-col px-[1rem] ${
            threaded ? "pt-[1.25rem]" : "pt-[3.75rem]"
          } pb-[4.5rem] md:pb-[1.5rem]`}
        >
          {writeFailure && !workspaceReadIssue && (
            <div
              role="alert"
              className="mb-4 rounded-md border border-[var(--to-warning)] bg-[var(--to-surface-2)] p-3 text-sm text-[var(--to-ink)]"
            >
              <p className="font-medium">
                {writeFailure.reason === "quota"
                  ? "Browser storage is full. Recent changes are only in this tab."
                  : "Browser storage refused the save. Recent changes are only in this tab."}
              </p>
              <p className="mt-1 text-[var(--to-ink-3)]">
                They will be lost if this tab closes or reloads.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={exportUnsavedWorkspaces}>
                  Export unsaved workspaces
                </Button>
                <Button size="sm" onClick={retryWorkspaceWrite}>
                  Retry save
                </Button>
              </div>
            </div>
          )}
          {workspaceReadIssue && (
            <div
              role="alert"
              className="mb-4 rounded-md border border-[var(--to-warning)] bg-[var(--to-surface-2)] p-3 text-sm text-[var(--to-ink)]"
            >
              <p className="font-medium">
                {workspaceReadIssue.kind === "invalid"
                  ? "Saved workspace data could not be read."
                  : "Browser storage could not be accessed."}
              </p>
              <p className="mt-1 text-[var(--to-ink-3)]">
                {workspaceReadIssue.kind === "invalid"
                  ? "The original saved value has been left untouched. This tab is using a temporary workspace and will not write over it."
                  : "This tab is using a temporary workspace. Workspace changes will not be saved until storage is available."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {workspaceReadIssue.kind === "invalid" && (
                  <Button size="sm" variant="outline" onClick={exportOriginalStorage}>
                    Export original data
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={exportUnsavedWorkspaces}>
                  Export this tab&apos;s workspaces
                </Button>
                <Button size="sm" onClick={retryWorkspaceRead}>
                  Retry
                </Button>
              </div>
            </div>
          )}
          <ThreadWorkspace
            workspace={current}
            analyses={analyses}
            prevOf={prevOf}
            planOf={planOf}
            onOutcome={recordOutcome}
            onDeleteReport={deleteReport}
            onBranch={branchFrom}
            onRetry={retryMessage}
            onRerun={rerun}
            busy={busy}
            reasoning={reasoning}
            composer={composer}
          />
          <div ref={endRef} />
        </main>
      </div>

      </div>

      {/* Below 768px the sidebar is hidden, so these controls move to the
          bottom of the screen instead of disappearing entirely. */}
      <MobileBar
        onNewChat={() => {
          create();
        }}
        onChats={chats.toggle}
        onSettings={() => {
          window.location.href = "/settings";
        }}
      />

          </>
        )}
      </SidebarControls>
    </SidebarProvider>
  );
}
