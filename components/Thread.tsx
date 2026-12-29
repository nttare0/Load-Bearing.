"use client";

import { Fragment, type ReactNode } from "react";
import { FlaskConical, Sparkles } from "lucide-react";
import AIAttachment from "@/components/ai-attachment";
import AICitations, { type AnswerPart } from "@/components/ai-citations";
import { CollapsibleRow } from "@/components/CollapsibleRow";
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
  busy,
  mirofish,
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
  busy: boolean;
  /** Whether the simulation skill is enabled on this deployment. */
  mirofish?: boolean;
}) {
  return (
    <div className="flex flex-col gap-[1.75rem]">
      {messages.map((message) => {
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
                  className="max-w-[85%] whitespace-pre-wrap rounded-[1.25rem] bg-[var(--to-surface-2)] px-[0.875rem] py-[0.625rem] text-[0.9375rem] leading-[1.55] text-foreground"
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
              <div className="flex flex-col gap-[0.375rem]">
                {message.sources && message.sources.length > 0 ? (
                  <AICitations
                    parts={sourcedParts(message.text, message.sources.map((s) => s.id))}
                    sources={message.sources}
                    className="max-w-none whitespace-pre-wrap"
                  />
                ) : (
                  <p className="max-w-[46rem] whitespace-pre-wrap text-[0.9375rem] leading-[1.65] text-foreground">
                    {message.text}
                  </p>
                )}
                <p className="max-w-[46rem] text-[0.75rem] leading-[1.55] text-ink-3">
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
              <p className="max-w-[46rem] whitespace-pre-wrap text-[0.9375rem] leading-[1.6] text-ink-2">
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
                    <span className="flex items-baseline gap-[0.375rem]">
                      <span>{analysis.claims.length} claims</span>
                      <span aria-hidden>·</span>
                      <span>run {analysis.run ?? 1}</span>
                      {message.passes && message.passes.length > 0 && (
                        <>
                          <span aria-hidden>·</span>
                          <span>{formatDuration(message.passes.reduce((n, p) => n + p.ms, 0))}</span>
                        </>
                      )}
                    </span>
                  }
                >
                  {message.passes && message.passes.length > 0 && (
                    <PassTrace passes={message.passes} />
                  )}
                  <Report
                    mirofish={mirofish}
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
            <MetaLine at={message.at}>
              {message.lookedAt && (
                <>
                  <span aria-hidden>·</span>
                  <span>
                    read {message.lookedAt.analyses} reports · {message.lookedAt.claims} claims ·{" "}
                    {message.lookedAt.tested} tested
                  </span>
                </>
              )}
            </MetaLine>
          </div>
        );
      })}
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

/**
 * An answer's paragraphs as citation parts: the sources search actually
 * returned back the whole answer, so they hang on its last paragraph —
 * the chip's preview lists them all, and no span claims a backing the
 * provider never gave it.
 */
function sourcedParts(text: string, sourceIds: string[]): AnswerPart[] {
  const paragraphs = text.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  const parts: AnswerPart[] = [];
  paragraphs.forEach((paragraph, i) => {
    if (i > 0) parts.push({ text: "\n\n" });
    parts.push(
      i === paragraphs.length - 1
        ? { text: paragraph, cite: sourceIds }
        : { text: paragraph }
    );
  });
  return parts.length > 0 ? parts : [{ text, cite: sourceIds }];
}
