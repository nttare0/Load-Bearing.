"use client";

import { useState } from "react";
import { Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import AIPrompt, { type PromptModel } from "@/components/ai-prompt";
import AIAttachment from "@/components/ai-attachment";
import { THINKING, type Effort } from "@/lib/effort";
import { guessIntent, type Intent } from "@/lib/intent";
import type { MessageFile } from "@/lib/workspace";
import { readFiles, type PendingAttachment } from "@/lib/read-files";

/**
 * The composer: the Kokonut prompt box, wired to the page's send path.
 *
 * The box handles typing, attaching files, the effort menu and the send/stop
 * button. This component keeps what the box does not have: the strip under it
 * (where the work lands, how many reports there are, what this message looks
 * like it will become, the live stage, Keep, and whether the run is live or
 * demo), the files being read above the box, and the two-step send.
 *
 * Sending hands the text and the effort level to `onSend`. The page asks
 * `/api/intent` and dispatches to the pipeline or the research route; the
 * composer does not care which.
 */

/** The three levels, in the order they climb. The ids are what the pipeline receives. */
const LEVELS: Effort[] = ["quick", "think", "deep"];

const levelLabel = (level: Effort) => THINKING[level].label;

/**
 * What the strip calls each destination. Short forms of INTENT_LABEL: the
 * strip has one line, and "Answering from your workspace" is the whole line.
 */
const DESTINATION_LABEL: Record<Intent, string> = {
  plan: "Plan",
  question: "Question",
};

const levelFromLabel = (label: string): Effort | null =>
  LEVELS.find((level) => levelLabel(level) === label) ?? null;

/** One model in the box: the app's own. Its menu is hidden, so only the levels show. */
const BOX_MODELS: PromptModel[] = [
  {
    name: "Load-Bearing",
    efforts: LEVELS.map(levelLabel),
    defaultEffort: levelLabel("quick"),
  },
];

export function Composer({
  onSend,
  busy,
  aiMode,
  keep,
  onKeepChange,
  stage,
  draft,
  thinking,
  onThinking,
  onAttachProgress,
  pendingFiles,
}: {
  /**
   * Hand the message over. The page asks `/api/intent` and dispatches to the
   * pipeline or the research route; the composer does not care which.
   */
  onSend: (text: string, keep: boolean, effort?: string, files?: MessageFile[]) => void | Promise<void>;
  busy: boolean;
  aiMode: "demo" | "live" | null;
  keep: boolean;
  onKeepChange: (value: boolean) => void;
  /** The pipeline stage currently running, when one is. */
  stage?: string | null;
  /** Text pushed in from outside, e.g. an example chip on the empty state. */
  draft?: string;
  /** The level a plain send uses, the same value the spine shows. */
  thinking: Effort;
  onThinking: (effort: Effort) => void;
  /**
   * Attachment lifecycle, for the thread to draw while files are read:
   * real upload share, then reading, then null when the send proceeds.
   */
  onAttachProgress?: (pending: PendingAttachment[] | null) => void;
  /** Files mid-read, drawn above the box until their text lands. */
  pendingFiles?: PendingAttachment[] | null;
}) {
  const [text, setText] = useState("");
  const trimmed = text.trim();
  // A preview, from the same fallback the router uses when it cannot ask the
  // model. On send the model decides; this only stops the strip lying about
  // Act messages by calling every non-question a plan.
  const predicted: Intent | null = trimmed ? guessIntent(trimmed) : null;

  /**
   * Sits inside the box's toolbar, beside the effort menu: what this message
   * will become, whether it is kept, and whether a model is answering. The
   * destination pill and the Keep box used to live in a strip under the box.
   */
  const toolbar = (
    <>
      <span
        className={`flex shrink-0 items-center gap-[0.25rem] rounded-[var(--to-radius-pill)] border px-[0.5rem] py-[0.125rem] text-[0.75rem] ${
          predicted ? "border-[var(--to-border-strong)] text-ink-2" : "border-[var(--to-border)] text-ink-3"
        }`}
        title="One box, two destinations: a plan is analysed, a question is answered from this chat. On send the model makes the final call; this previews the fallback guess."
      >
        <Sparkles className="size-3" aria-hidden />
        {predicted ? DESTINATION_LABEL[predicted] : "Plan / Question"}
      </span>
      <label className="flex shrink-0 cursor-pointer items-center gap-[0.25rem] px-[0.25rem] text-[0.75rem] text-ink-3">
        <input
          type="checkbox"
          checked={keep}
          onChange={(event) => onKeepChange(event.target.checked)}
          className="size-3 accent-[var(--to-accent)]"
        />
        Keep
      </label>
      <span
        className="lb-mono flex shrink-0 items-center gap-[0.25rem] text-[0.6875rem] text-ink-3"
        title={
          aiMode === "live"
            ? "A model key is configured on the server — sends use the live model"
            : aiMode === "demo"
              ? "No model key on the server — demo answers from this workspace only"
              : "Still checking whether a model key is configured"
        }
      >
        <ShieldCheck aria-hidden className="size-3" />
        {aiMode === "live" ? "live" : aiMode === "demo" ? "demo" : "—"}
      </span>
    </>
  );

  return (
    <div className="flex flex-col gap-[0.5rem]">
      {/* Files being read sit directly above the box, right-aligned like
          the message they are about to become: the chip the thread draws
          for a sent file uses this same width, so nothing jumps when the
          read finishes and the turn appears. Inside the composer they also
          stay put when the thread scrolls — the sticky bar carries them. */}
      {pendingFiles && pendingFiles.length > 0 && (
        <div className="flex flex-col items-end gap-2" aria-label="Files being read">
          {pendingFiles.map((f, i) => (
            <div key={`${f.name}-${i}`} className="w-full max-w-[24rem]">
              <AIAttachment
                file={{ name: f.name, size: f.size }}
                status={f.phase}
                uploaded={f.share}
              />
            </div>
          ))}
        </div>
      )}
      <AIPrompt
        models={BOX_MODELS}
        defaultModel={BOX_MODELS[0].name}
        showModel={false}
        headerText=""
        commands={[]}
        placeholder="Paste a plan to test it, or ask anything…"
        toolbar={toolbar}
        value={text}
        onValueChange={setText}
        draft={draft}
        effort={levelLabel(thinking)}
        onEffortChange={(label) => {
          const level = levelFromLabel(label);
          if (level) onThinking(level);
        }}
        busy={busy}
        onSubmit={async (value, _model, { effort, files, signal }) => {
          const read =
            files.length > 0
              ? await readFiles(
                  files,
                  (pending) => onAttachProgress?.(pending.length > 0 ? pending : null),
                  signal
                )
              : { texts: [], attached: [], failed: [], aborted: false };
          onAttachProgress?.(null);
          // Stopped mid-read: the uploads are cancelled and the pending
          // cards cleared above. Sending anyway would fire a message the
          // person just told the box to drop.
          if (read.aborted) return;
          for (const f of read.failed) {
            toast.message(
              f.reason
                ? `Could not read ${f.name}. ${f.reason}`
                : `Could not read ${f.name}, so it was not sent.`
            );
          }
          const message = [value, ...read.texts].filter((part) => part.trim().length > 0).join("\n\n");
          const level = (effort && levelFromLabel(effort)) || thinking;
          await onSend(message, keep, level, read.attached.length > 0 ? read.attached : undefined);
        }}
        onStop={() => {
          // The run keeps going to the end: half an analysis would be a claim
          // list the app cannot stand behind. Stop only stops the box's own
          // waiting, so say so rather than pretending the work halted.
          document.getElementById("composer-end")?.scrollIntoView({ behavior: "smooth" });
        }}
        className="w-full max-w-none py-0"
      />

      {/* Under the box only while work is running: the live stage. Nothing
          else lives here any more. */}
      {busy && stage && (
        <div
          className="lb-mono flex min-w-0 items-center gap-[0.5rem] px-[0.25rem] text-[0.75rem] text-ink-2"
          role="status"
        >
          <Loader2 className="size-3 shrink-0 animate-spin" aria-hidden />
          <span className="truncate">{stage}</span>
        </div>
      )}
      <div id="composer-end" />
    </div>
  );
}
