"use client";

import { Fragment } from "react";
import { Bot, FlaskConical, MessageSquare, Search, Sparkles } from "lucide-react";
import AIAttachment from "@/components/ai-attachment";
import { CollapsibleRow } from "@/components/CollapsibleRow";
import { PassTrace } from "@/components/PassTrace";
import { ReasoningPanel } from "@/components/ReasoningPanel";
import { Report } from "@/components/Report";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Analysis } from "@/lib/schema";
import type { Message } from "@/lib/workspace";

/**
 * The conversation, as the page's main column.
 *
 * Turns are not bubbles: a plan you pasted is a block of text set the way a
 * document would set it, and a report opens in place as a full report rather
 * than a summary that hides the evidence behind a link.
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
    <div className="flex flex-col gap-[1.5rem]">
      {messages.map((message) => {
        if (message.role === "user") {
          return (
            <div key={message.id} className="flex flex-col gap-[0.25rem]">
              <div className="flex items-center gap-[0.5rem]">
                <MessageSquare aria-hidden className="size-3.5 shrink-0 text-ink-3" />
                <span className="text-[0.8125rem] text-ink-3">You</span>
                <span className="lb-mono text-[0.6875rem] text-ink-3">
                  {new Date(message.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
              {message.files?.map((file, index) => (
                <div key={`${message.id}-file-${index}`} className="max-w-[24rem] pl-[1.25rem] pb-[0.5rem]">
                  {/* Metadata only: the card shows what was read, never a demo answer. */}
                  <AIAttachment
                    file={{ name: file.name, size: file.size, pages: file.pages ?? undefined }}
                    status="done"
                  />
                </div>
              ))}
              <p className="max-w-[46rem] whitespace-pre-wrap pl-[1.25rem] text-[0.9375rem] leading-[1.6] text-foreground">
                {message.text}
              </p>
            </div>
          );
        }

        const analysis = message.analysisId ? analyses[message.analysisId] : undefined;

        return (
          <div key={message.id} className="flex flex-col gap-[0.625rem]">
            <div className="flex flex-wrap items-center gap-[0.5rem]">
              <span className="lb-label flex items-center gap-[0.375rem] text-[0.6875rem]">
                <Bot className="size-3.5" aria-hidden /> Load-Bearing
              </span>
              {message.kind === "answer" ? (
                <span className="flex items-center gap-[0.25rem] text-[0.6875rem] text-ink-3">
                  <Search className="size-3" aria-hidden /> Answer
                </span>
              ) : message.kind === "act" ? (
                <span className="flex items-center gap-[0.25rem] text-[0.6875rem] text-ink-3">
                  <Bot className="size-3" aria-hidden /> Act finished
                </span>
              ) : message.kind === "error" ? (
                <Badge variant="contradicted">did not finish</Badge>
              ) : (
                <span className="flex items-center gap-[0.25rem] text-[0.6875rem] text-ink-3">
                  <FlaskConical className="size-3" aria-hidden /> Report
                </span>
              )}
              {message.lookedAt && (
                <span className="lb-mono text-[0.6875rem] text-ink-3">
                  read {message.lookedAt.analyses} reports · {message.lookedAt.claims} claims ·{" "}
                  {message.lookedAt.tested} tested
                </span>
              )}
            </div>

            {message.kind === "answer" && (
              <div className="flex flex-col gap-[0.5rem] border-l-2 border-l-[var(--to-border-strong)] pl-[0.75rem]">
                <p className="max-w-[46rem] whitespace-pre-wrap text-[0.9375rem] leading-[1.6] text-ink-2">
                  {message.text}
                </p>
                <p className="lb-mono text-[0.6875rem] leading-[1.5] text-ink-3">
                  {message.basis === "general"
                    ? "General knowledge, not checked against a source. Claims about this workspace come from its reports — run a claim's test for evidence."
                    : "Answered from this workspace only. No sources were opened — run a claim's test for evidence."}
                </p>
              </div>
            )}

            {message.kind === "act" && (
              <div className="flex max-w-[42rem] flex-col gap-[0.375rem] rounded-[var(--to-radius)] border border-[var(--to-border)] bg-[var(--to-surface-2)] px-[0.875rem] py-[0.75rem]">
                <p className="whitespace-pre-wrap text-[0.9375rem] leading-[1.6] text-ink-2">
                  {message.text}
                </p>
                <p className="lb-mono text-[0.6875rem] leading-[1.5] text-ink-3">
                  Done in your connected apps. The step-by-step record is in the Act activity card.
                </p>
              </div>
            )}

            {message.kind === "error" && (
              <p className="text-[0.875rem] leading-[1.55] text-ink-2">{message.text}</p>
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
          </div>
        );
      })}
    </div>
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
