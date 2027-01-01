"use client";

import { Fragment, type ReactNode, useEffect, useState } from "react";
import { Check, Copy, FileDown, FlaskConical, GitBranch, RotateCcw, Sparkles } from "lucide-react";
import { downloadAnswerPdf } from "@/lib/pdf";
import AIAttachment from "@/components/ai-attachment";
import { CollapsibleRow } from "@/components/CollapsibleRow";
import { Markdown } from "@/components/Markdown";
import { PassTrace } from "@/components/PassTrace";
import { ReasoningPanel } from "@/components/ReasoningPanel";
import { Report } from "@/components/Report";
import { Button } from "@/components/ui/button";
import { GridReveal } from "@/components/ui/grid-reveal";
import type { Analysis } from "@/lib/schema";
import type { Message } from "@/lib/workspace";

/**
 * The conversation, as the page's main column.
 *
 * Turns carry no nameplate. The structure follows the shape a chat
 * transcript already taught people to read:
 *
 * - what you said is a bubble, right-aligned, with nothing over it;
 * - what came back starts flush at the margin as plain prose, and the work
 *   behind it is a muted one-line row ("Thought process · …") above the
 *   answer it produced, collapsed once the turn is finished;
 * - the small print goes *under* a turn, not over it: when it happened,
 *   what an answer was based on, what it read. A "You / Load-Bearing"
 *   header over every message is noise the reader pays for on every turn
 *   and learns nothing from after the first.
 *
 * A report still opens in place as a full report rather than a summary
 * that hides the evidence behind a link — that part was never the problem.
 */
export function Thread({
  messages,
  analyses,
  prevOf,
  planOf,
  onOutcome,
  onDeleteReport,
  onRerun,
  onBranch,
  onRetry,
  busy,
}: {
  messages: Message[];
  analyses: Record<string, Analysis>;
  /** The earlier run of the same plan, for the diff. */
  prevOf: (analysisId: string) => Analysis | undefined;
  /** The plan a report belongs to, so "run again" knows what to run. */
  planOf: (analysisId: string) => string | undefined;
  onOutcome: (analysisId: string, ref: string, outcome: "confirmed" | "broken" | "inconclusive") => void;
  onDeleteReport: (analysisId: string) => void;
  onRerun: (planId: string) => void;
  /** Starts a branch that keeps this message and everything before it. */
  onBranch?: (messageId: string) => void;
  /** Sends the question again. For an answer, the question that produced it. */
  onRetry?: (messageId: string) => void;
  busy: boolean;
}) {
  const renderMessage = (message: Message) => {
        if (message.role === "user") {
          return (
            <div key={message.id} className="flex flex-col items-end gap-[0.375rem]">
              {message.files?.map((file, index) => (
                <div key={`${message.id}-file-${index}`} className="w-full max-w-[24rem]">
                  {/* Metadata only: the card shows what was read, never a demo answer. */}
                  <AIAttachment
                    file={{ name: file.name, size: file.size, pages: file.pages ?? undefined }}
                    status="done"
                  />
                </div>
              ))}
              {message.images?.map((image, index) => (
                // The picture the person attached, as it was sent (shrunk).
                <img
                  key={`${message.id}-image-${index}`}
                  src={`data:${image.mime};base64,${image.data}`}
                  alt="Attached picture"
                  className="max-h-[18rem] max-w-[min(24rem,100%)] rounded-[1rem] border border-[var(--to-border)] object-contain"
                />
              ))}
              {message.text.trim() && (
                <p
                  title={new Date(message.at).toLocaleString()}
                  className="max-w-[85%] whitespace-pre-wrap rounded-[1rem] bg-[var(--to-surface-2)] px-[1rem] py-[0.5rem] text-[0.9375rem] leading-[1.6] text-foreground"
                >
                  {message.text}
                </p>
              )}
            </div>
          );
        }

        const analysis = message.analysisId ? analyses[message.analysisId] : undefined;

        return (
          <div key={message.id} className="flex flex-col gap-[0.625rem]">
            {message.kind === "answer" && (
              <div className="flex flex-col gap-[0.5rem]">
                <Markdown>{message.text}</Markdown>
                {message.images?.map((image, index) => (
                  // A picture the model made, kept in the chat.
                  <MadePicture
                    key={`${message.id}-made-${index}`}
                    src={`data:${image.mime};base64,${image.data}`}
                    alt="Picture made for this question"
                  />
                ))}
                {message.sources && message.sources.length > 0 && (
                  <ol className="flex max-w-[720px] flex-col gap-[0.25rem] text-[0.8125rem] text-ink-2">
                    {message.sources.map((source) => (
                      <li key={source.id} className="truncate">
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="text-[var(--to-accent)] hover:underline"
                        >
                          {source.title || source.url}
                        </a>
                      </li>
                    ))}
                  </ol>
                )}
                {/* A plain general answer carries no note. A searched one still says
                    what it is, and a workspace answer says where it came from. */}
                {(message.basis !== "general" || message.searched) && (
                  <p className="max-w-[720px] text-[0.75rem] leading-[1.55] text-ink-3">
                    {message.basis === "general"
                      ? "Answered with web search just now — the model's knowledge plus what it found. Fresher than training, but still not checked evidence: run a claim's test to verify a claim."
                      : "Answered from this workspace only. No sources were opened — run a claim's test for evidence."}
                  </p>
                )}
              </div>
            )}

            {message.kind === "act" && (
              <div className="flex max-w-[42rem] flex-col gap-[0.375rem] rounded-[var(--to-radius)] border border-[var(--to-border)] bg-[var(--to-surface-2)] px-[0.875rem] py-[0.75rem]">
                <p className="whitespace-pre-wrap text-[0.9375rem] leading-[1.6] text-foreground">
                  {message.text}
                </p>
                <p className="text-[0.75rem] leading-[1.55] text-ink-3">
                  From an earlier version of this chat, when Load-Bearing could act in connected apps.
                </p>
              </div>
            )}

            {message.kind === "error" && (
              <p className="max-w-[720px] whitespace-pre-wrap text-[0.9375rem] leading-[1.6] text-ink-2">
                {message.text}
              </p>
            )}

            {analysis && (
              <Fragment>
                {/* The thinking, folded, above the answer it produced — the same
                    order it happened in. It is collapsed here because this turn
                    is finished: the summary is what you want when rereading, and
                    the steps are one click away if the ranking looks wrong. */}
                {message.reasoning && message.reasoning.length > 0 && (
                  <ReasoningPanel steps={message.reasoning} running={false} finished />
                )}
                <CollapsibleRow
                  icon={<FlaskConical aria-hidden className="size-3.5 shrink-0 text-ink-3" />}
                  label={analysis.title}
                  meta={
                    message.passes && message.passes.length > 0 ? (
                      <span>{formatDuration(message.passes.reduce((n, p) => n + p.ms, 0))}</span>
                    ) : undefined
                  }
                >
                  {message.passes && message.passes.length > 0 && (
                    <PassTrace passes={message.passes} />
                  )}
                  <Report
                    analysis={analysis}
                    persisted
                    previous={prevOf(analysis.id)}
                    onRerun={planOf(analysis.id) ? () => onRerun(planOf(analysis.id)!) : undefined}
                    rerunBusy={busy}
                    onOutcome={(ref, outcome) => onOutcome(analysis.id, ref, outcome)}
                    onDelete={() => onDeleteReport(analysis.id)}
                  />
                </CollapsibleRow>
              </Fragment>
            )}

            {message.kind === "report" && !analysis && (
              <div className="flex items-center gap-[0.5rem] rounded-[var(--to-radius)] border border-[var(--to-border)] px-[0.75rem] py-[0.5rem]">
                <Sparkles className="size-3.5 text-ink-3" aria-hidden />
                <p className="text-[0.8125rem] text-ink-2">
                  This report is in storage but not loaded here.{" "}
                  <Button variant="link" size="sm" className="h-auto p-0 text-[0.8125rem]" onClick={() => onDeleteReport(message.analysisId!)}>
                    Forget this turn
                  </Button>
                </p>
              </div>
            )}

          </div>
        );
  };

  return (
    <div className="flex flex-col gap-[2rem]">
      {messages.map((message) => (
        <div key={message.id} className="group/msg relative flex flex-col">
          {renderMessage(message)}
          <MessageToolbar
            message={message}
            align={message.role === "user" ? "end" : "start"}
            canRetry={(message.role === "user" || message.kind === "answer") && !!onRetry}
            canBranch={!!onBranch}
            busy={busy}
            onRetry={onRetry ? () => onRetry(message.id) : undefined}
            onBranch={onBranch ? () => onBranch(message.id) : undefined}
            onPdf={
              message.kind === "answer" && message.text.trim()
                ? () =>
                    void downloadAnswerPdf({
                      text: message.text,
                      images: message.images,
                      at: message.at,
                    })
                : undefined
            }
          />
        </div>
      ))}
    </div>
  );
}

/**
 * A picture the model made. It reveals as a grid when it arrives, sized to
 * its own proportions and capped at 28rem tall, as the plain image was. If the
 * picture cannot be read it falls back to the plain image.
 */
function MadePicture({ src, alt }: { src: string; alt: string }) {
  const [shape, setShape] = useState<{ aspect: number } | "failed" | null>(null);

  useEffect(() => {
    const probe = new Image();
    probe.onload = () => {
      if (probe.naturalWidth > 0 && probe.naturalHeight > 0) {
        setShape({ aspect: probe.naturalWidth / probe.naturalHeight });
      } else {
        setShape("failed");
      }
    };
    probe.onerror = () => setShape("failed");
    probe.src = src;
    return () => {
      probe.onload = null;
      probe.onerror = null;
    };
  }, [src]);

  if (shape === "failed") {
    return (
      <img
        src={src}
        alt={alt}
        className="max-h-[28rem] max-w-full rounded-[var(--to-radius)] border border-[var(--to-border)] object-contain"
      />
    );
  }
  // Nothing is shown until the proportions are known, so the frame never jumps.
  if (!shape) return null;
  return (
    <div className="w-full" style={{ maxWidth: `calc(28rem * ${shape.aspect})` }}>
      <GridReveal
        src={src}
        alt={alt}
        aspect={shape.aspect}
        className="border border-[var(--to-border)]"
      />
    </div>
  );
}

/**
 * The row under each turn. It is out of the flow (absolutely placed in the gap
 * between turns), so it takes no space: the reply sits 32px under the message
 * it answers. Hidden until the turn is hovered or focused; touch screens show
 * it always, because they have no hover.
 */
function MessageToolbar({
  message,
  align,
  canRetry,
  canBranch,
  busy,
  onRetry,
  onBranch,
  onPdf,
}: {
  message: Message;
  align: "start" | "end";
  canRetry: boolean;
  canBranch: boolean;
  busy: boolean;
  onRetry?: () => void;
  onBranch?: () => void;
  onPdf?: () => void;
}) {
  return (
    <div
      className={`absolute top-full z-[1] flex items-center gap-0.5 pt-0.5 opacity-0 transition-opacity group-hover/msg:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100 ${
        align === "end" ? "right-0" : "left-0"
      }`}
    >
      <span
        className="px-1.5 text-[0.6875rem] text-ink-3"
        title={new Date(message.at).toLocaleString()}
      >
        {relativeTime(message.at)}
      </span>
      <CopyButton text={message.text} />
      {onPdf && (
        <ToolbarButton label="Save as PDF" onClick={onPdf}>
          <FileDown aria-hidden className="size-[14px]" />
        </ToolbarButton>
      )}
      {canRetry && onRetry && (
        <ToolbarButton label="Retry" disabled={busy} onClick={onRetry}>
          <RotateCcw aria-hidden className="size-[14px]" />
        </ToolbarButton>
      )}
      {canBranch && onBranch && (
        <ToolbarButton label="Branch from here" disabled={busy} onClick={onBranch} showLabel>
          <GitBranch aria-hidden className="size-[14px]" />
        </ToolbarButton>
      )}
    </div>
  );
}

const TOOLBAR_BUTTON =
  "flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs text-ink-3 transition-colors hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C] disabled:opacity-50";

function ToolbarButton({
  label,
  onClick,
  disabled,
  showLabel,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  showLabel?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={TOOLBAR_BUTTON}
    >
      {children}
      {showLabel && label}
    </button>
  );
}

/** Copies the turn's text; the icon turns into a tick for a moment. */
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label="Copy"
      title="Copy"
      className={TOOLBAR_BUTTON}
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(
          () => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
          },
          () => {}
        );
      }}
    >
      {copied ? <Check aria-hidden className="size-[14px]" /> : <Copy aria-hidden className="size-[14px]" />}
    </button>
  );
}

/** A run's wall clock, short enough for a summary line. */
function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 10_000) return `${Math.round(ms / 100) / 10}s`;
  if (ms < 60_000) return `${Math.round(ms / 1000)}s`;
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}m ${String(total % 60).padStart(2, "0")}s`;
}

/** "just now", "3m ago", "2d ago" — coarse on purpose; the exact time is one hover away. */
function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff) || diff < 45_000) return "just now";
  const minutes = Math.round(diff / 60_000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
