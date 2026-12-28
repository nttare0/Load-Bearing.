"use client";

import { useState } from "react";
import { Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import AIPrompt, { type PromptModel } from "@/components/ai-prompt";
import { THINKING, type Effort } from "@/lib/effort";
import { guessIntent, type Intent } from "@/lib/intent";
import type { MessageFile } from "@/lib/workspace";

/**
 * The composer: the Kokonut prompt box, wired to the page's send path.
 *
 * The box handles typing, attaching files, the effort menu and the send/stop
 * button. This component keeps what the box does not have: the strip under it
 * (where the work lands, how many reports there are, what this message looks
 * like it will become, the live stage, Keep, and whether the run is live or
 * demo), and the two-step send.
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
 * strip has one line, and "Acting in your connected apps" is the whole line.
 */
const DESTINATION_LABEL: Record<Intent, string> = {
  plan: "Plan",
  question: "Question",
  act: "Act · connected apps",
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

/**
 * Reads uploaded files to text with the existing extractor. A file that does not
 * come back as text is left out, and the person is told which one.
 */
async function readFiles(
  files: File[],
): Promise<{ texts: string[]; attached: MessageFile[] }> {
  const texts: string[] = [];
  const attached: MessageFile[] = [];
  for (const file of files) {
    let text: string | undefined;
    let pages: number | null = null;
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/extract", { method: "POST", body });
      const data = (await response.json()) as { text?: string; pages?: number | null };
      text = data.text;
      pages = typeof data.pages === "number" && data.pages > 0 ? data.pages : null;
    } catch {
      // Handled below with the rest of the failures.
    }
    if (text) {
      texts.push(text);
      attached.push({ name: file.name, size: file.size, pages });
    } else {
      toast.message(`Could not read ${file.name}, so it was not sent.`);
    }
  }
  return { texts, attached };
}

export function Composer({
  onSend,
  busy,
  aiMode,
  workspaceName,
  keep,
  onKeepChange,
  recent,
  stage,
  draft,
  thinking,
  onThinking,
}: {
  /**
   * Hand the message over. The page asks `/api/intent` and dispatches to the
   * pipeline or the research route; the composer does not care which.
   */
  onSend: (text: string, keep: boolean, effort?: string, files?: MessageFile[]) => void | Promise<void>;
  busy: boolean;
  aiMode: "demo" | "live" | null;
  workspaceName: string;
  keep: boolean;
  onKeepChange: (value: boolean) => void;
  recent: { id: string; title: string }[];
  /** The pipeline stage currently running, when one is. */
  stage?: string | null;
  /** Text pushed in from outside, e.g. an example chip on the empty state. */
  draft?: string;
  /** The level a plain send uses, the same value the spine shows. */
  thinking: Effort;
  onThinking: (effort: Effort) => void;
}) {
  const [text, setText] = useState("");
  const trimmed = text.trim();
  // A preview, from the same fallback the router uses when it cannot ask the
  // model. On send the model decides; this only stops the strip lying about
  // Act messages by calling every non-question a plan.
  const predicted: Intent | null = trimmed ? guessIntent(trimmed) : null;

  return (
    <div className="flex flex-col gap-[0.5rem]">
      <AIPrompt
        models={BOX_MODELS}
        defaultModel={BOX_MODELS[0].name}
        showModel={false}
        headerText=""
        commands={[]}
        placeholder="Paste a plan, ask about it, or tell it to act — “send the summary to #general”…"
        value={text}
        onValueChange={setText}
        draft={draft}
        effort={levelLabel(thinking)}
        onEffortChange={(label) => {
          const level = levelFromLabel(label);
          if (level) onThinking(level);
        }}
        busy={busy}
        onSubmit={async (value, _model, { effort, files }) => {
          const read = files.length > 0 ? await readFiles(files) : { texts: [], attached: [] };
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

      {/* The strip under the box: where the work lands, what this looks like
          it will become, and whether the run is live or demo. One line's
          worth of facts, not a second status panel. */}
      <div className="flex flex-wrap items-center gap-x-[0.625rem] gap-y-[0.375rem] px-[0.25rem] text-[0.75rem] text-ink-3">
        <span className="flex min-w-0 items-center gap-[0.3125rem]" title={workspaceName}>
          <span className="max-w-[11rem] truncate text-ink-2">{workspaceName}</span>
          <span aria-hidden className="text-[var(--to-border-strong)]">
            ·
          </span>
          <span className="shrink-0">
            {recent.length} report{recent.length === 1 ? "" : "s"}
          </span>
        </span>

        {busy && stage ? (
          <span
            className="lb-mono flex min-w-0 items-center gap-[0.25rem] text-[0.6875rem] text-ink-2"
            role="status"
          >
            <Loader2 className="size-3 shrink-0 animate-spin" aria-hidden />
            <span className="max-w-[14rem] truncate">{stage}</span>
          </span>
        ) : (
          <span
            className={`flex shrink-0 items-center gap-[0.3125rem] rounded-[var(--to-radius-pill)] border px-[0.5rem] py-[0.0625rem] text-[0.6875rem] ${
              predicted
                ? "border-[var(--to-border-strong)] text-ink-2"
                : "border-[var(--to-border)] text-ink-3"
            }`}
            title="One box, three destinations: a plan is analysed, a question is answered from this chat, an instruction acts in your connected apps. On send the model makes the final call; this previews the fallback guess."
          >
            <Sparkles className="size-3" aria-hidden />
            {predicted ? DESTINATION_LABEL[predicted] : "Plan · Question · Act"}
          </span>
        )}

        <span className="ml-auto flex items-center gap-[0.5rem]">
          <label className="flex cursor-pointer items-center gap-[0.3125rem] text-[0.75rem] text-ink-3">
            <input
              type="checkbox"
              checked={keep}
              onChange={(event) => onKeepChange(event.target.checked)}
              className="size-3 accent-[var(--to-accent)]"
            />
            Keep
          </label>
          <span className="lb-mono flex items-center gap-[0.25rem] text-[0.6875rem]">
            <ShieldCheck aria-hidden className="size-3" />
            {aiMode === "live" ? "live" : aiMode === "demo" ? "demo" : "—"}
          </span>
        </span>
      </div>
      <div id="composer-end" />
    </div>
  );
}
