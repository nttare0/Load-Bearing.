"use client";

import { Fragment, type ReactNode } from "react";
import { FlaskConical, GitBranch, Sparkles } from "lucide-react";
import AIAttachment from "@/components/ai-attachment";
import { CollapsibleRow } from "@/components/CollapsibleRow";
import { Markdown } from "@/components/Markdown";
import { PassTrace } from "@/components/PassTrace";
import { ReasoningPanel } from "@/components/ReasoningPanel";
import { Report } from "@/components/Report";
import { Button } from "@/components/ui/button";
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
                <p className="max-w-[720px] text-[0.75rem] leading-[1.55] text-ink-3">
                  {message.basis === "general"
                    ? message.searched
                      ? "Answered with web search just now — the model's knowledge plus what it found. Fresher than training, but still not checked evidence: run a claim's test to verify a claim."
                      : "General knowledge, not checked against a source. Claims about this workspace come from its reports — run a claim's test for evidence."
                    : "Answered from this workspace only. No sources were opened — run a claim's test for evidence."}
                </p>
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

            {/* The small print, under the turn: when it happened, and for an
                answer, what it had read. The exact time is the title. */}
            <MetaLine at={message.at} />
          </div>
        );
  };

  return (
    <div className="flex flex-col gap-[1.75rem]">
      {messages.map((message) => (
        <div key={message.id} className="group/msg flex flex-col gap-[0.25rem]">
          {renderMessage(message)}
          {onBranch && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onBranch(message.id)}
              className="flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs text-ink-3 opacity-0 transition-opacity hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BA5B3C] disabled:opacity-0 group-hover/msg:opacity-100 pointer-coarse:opacity-100"
            >
              <GitBranch aria-hidden className="size-[14px]" />
              Branch from here
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/** When a turn happened, in the muted small print under it: "3m ago", with the exact time on hover. */
function MetaLine({ at, children }: { at: string; children?: ReactNode }) {
  return (
    <p
      className="flex flex-wrap items-center gap-x-[0.375rem] text-[0.6875rem] text-ink-3"
      title={new Date(at).toLocaleString()}
    >
      <span>{relativeTime(at)}</span>
      {children}
    </p>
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
