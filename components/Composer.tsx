"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "@/components/ui/toaster";
import AIPrompt, { type PromptModel } from "@/components/ai-prompt";
import AIAttachment from "@/components/ai-attachment";
import { THINKING, type Effort } from "@/lib/effort";
import type { MessageFile } from "@/lib/workspace";
import { readFiles, type PendingAttachment } from "@/lib/read-files";
import {
  type ChatImage,
  MAX_IMAGES,
  isChatImageFile,
  shrinkImage,
} from "@/lib/images";
import {
  type ChatDocument,
  MAX_DOCUMENTS,
  isPdfFile,
  readPdfForModel,
} from "@/lib/documents";

/**
 * Most base64 characters of pictures and PDFs sent in one message together.
 * The request body has a fixed limit; a PDF that would push past it is sent
 * as its extracted text only.
 */
const ATTACHMENT_BUDGET_CHARS = 3_600_000;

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
  onSend: (
    text: string,
    keep: boolean,
    effort?: string,
    files?: MessageFile[],
    images?: ChatImage[],
    documents?: ChatDocument[]
  ) => void | Promise<void>;
  busy: boolean;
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
          // Pictures are shown to the model, not read as text: they are shrunk
          // here and sent as images. Everything else is read as before.
          const pictures = files.filter(isChatImageFile).slice(0, MAX_IMAGES);
          const documents = files.filter((file) => !isChatImageFile(file));
          const images: ChatImage[] = [];
          for (const picture of pictures) {
            try {
              images.push(await shrinkImage(picture));
            } catch {
              toast.message(`Could not read ${picture.name}, so it was not sent.`);
            }
          }
          // PDFs go across as files too, so the model can read their layout and
          // scanned pages. Their text is read below either way.
          const documentsBudget = ATTACHMENT_BUDGET_CHARS - images.reduce((n, i) => n + i.data.length, 0);
          const modelDocuments: ChatDocument[] = [];
          let used = 0;
          for (const pdf of files.filter(isPdfFile).slice(0, MAX_DOCUMENTS)) {
            const doc = await readPdfForModel(pdf).catch(() => null);
            if (!doc) continue;
            if (used + doc.data.length > documentsBudget) {
              toast.message(`${pdf.name} is sent as text only: the attachments are too large to send together.`);
              continue;
            }
            used += doc.data.length;
            modelDocuments.push(doc);
          }
          const read =
            documents.length > 0
              ? await readFiles(
                  documents,
                  (pending) => onAttachProgress?.(pending.length > 0 ? pending : null),
                  signal
                )
              : { texts: [], attached: [], failed: [], truncated: [], aborted: false };
          onAttachProgress?.(null);
          // Stopped mid-read: the uploads are cancelled and the pending
          // cards cleared above. Sending anyway would fire a message the
          // person just told the box to drop.
          if (read.aborted) return;
          // Cut text is still sent, so say what the model will not see.
          for (const t of read.truncated) {
            toast.message(
              `${t.name} is longer than the limit. The model will only see the first ${t.kept.toLocaleString()} characters.`
            );
          }
          for (const f of read.failed) {
            // A PDF whose text could not be read still reached the model as a
            // file, so it was sent; say nothing that suggests otherwise.
            if (modelDocuments.some((doc) => doc.name === f.name)) {
              toast.message(`${f.name} is sent as a file; its text could not be extracted.`);
              continue;
            }
            toast.message(
              f.reason
                ? `Could not read ${f.name}. ${f.reason}`
                : `Could not read ${f.name}, so it was not sent.`
            );
          }
          const typed = [value, ...read.texts].filter((part) => part.trim().length > 0).join("\n\n");
          // A picture with no words still asks something: say what is wanted.
          const message = typed || (images.length > 0 ? "What is in this picture?" : "");
          const level = (effort && levelFromLabel(effort)) || thinking;
          await onSend(
            message,
            false,
            level,
            read.attached.length > 0 ? read.attached : undefined,
            images.length > 0 ? images : undefined,
            modelDocuments.length > 0 ? modelDocuments : undefined
          );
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
