"use client";

import { useCallback, useMemo, useState } from "react";
import { ChevronDown, Download, FileJson, FileText, Link as LinkIcon, RotateCw, Share2 } from "lucide-react";
import { DeleteButton } from "@/components/rare/delete-button";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ClaimCard } from "@/components/ClaimCard";
import { DependencyGraph } from "@/components/DependencyGraph";
import { PriorityChart } from "@/components/PriorityChart";
import { ProgressPanel } from "@/components/ProgressPanel";
import { ResearchPanel } from "@/components/ResearchPanel";
import { RunDiff } from "@/components/RunDiff";
import { VerdictBanner } from "@/components/VerdictBanner";
import { StatusBadge } from "@/components/ConfidenceBadge";
import { toJson, toMarkdown } from "@/lib/export";
import { downloadPdf } from "@/lib/pdf";
import { bandLabel } from "@/lib/score";
import { verdictOf } from "@/lib/verdict";
import type { Analysis, Claim } from "@/lib/schema";

type Props = {
  analysis: Analysis;
  persisted: boolean;
  /** Someone else's report: results are visible, actions belong to the owner. */
  readOnly?: boolean;
  onDelete?: () => void;
  onOutcome?: (ref: string, outcome: "confirmed" | "broken" | "inconclusive") => void;
  /** The previous run of the same plan, when there is one to compare against. */
  previous?: Analysis;
  /** Re-run this plan's latest text. Absent on a shared report. */
  onRerun?: () => void;
  rerunBusy?: boolean;
  /** Whether the simulation skill is enabled on this deployment. Off by
   *  default: a tab that only ever says "not enabled" is a dead end. */
  mirofish?: boolean;
};

export function Report({
  analysis,
  persisted,
  readOnly = false,
  onDelete,
  onOutcome,
  previous,
  onRerun,
  rerunBusy = false,
  mirofish = false,
}: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState("graph");

  /**
   * Clicking a claim in the graph should take you to the claim. The old
   * handler ran a querySelector and threw the result away, so nothing moved.
   */
  const focusClaim = useCallback((claim: Claim) => {
    // The cards are on the page itself now, so nothing needs mounting first —
    // but a frame still lets the browser settle before scrolling.
    requestAnimationFrame(() => {
      document
        .getElementById(`claim-${claim.ref}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, []);

  const jumpTo = useCallback((ref: string) => {
    requestAnimationFrame(() => {
      document.getElementById(`claim-${ref}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, []);

  const counts = useMemo(() => {
    const c = { load: 0, structural: 0, light: 0, fact: 0, guess: 0, unverified: 0, contradicted: 0 };
    for (const claim of analysis.claims) {
      if (claim.priority >= 8) c.load += 1;
      else if (claim.priority >= 5) c.structural += 1;
      else c.light += 1;
      c[claim.status] += 1;
    }
    return c;
  }, [analysis.claims]);

  const markdown = useMemo(() => toMarkdown(analysis), [analysis]);
  // Derived, not authored: the headline at the top of the page is the report's
  // own top claim in one sentence (lib/verdict.ts).
  const verdict = useMemo(() => verdictOf(analysis), [analysis]);

  const download = useCallback(
    async (kind: "md" | "json" | "pdf") => {
      setBusy(kind);
      try {
        if (kind === "pdf") {
          await downloadPdf(analysis);
        } else {
          const blob = new Blob([kind === "md" ? markdown : toJson(analysis)], {
            type: kind === "md" ? "text/markdown" : "application/json",
          });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `${slug(analysis.title)}.${kind}`;
          a.click();
          URL.revokeObjectURL(url);
        }
        toast.success(`Report exported as ${kind.toUpperCase()}`);
      } catch {
        toast.error("The export failed. Try the Markdown version.");
      } finally {
        setBusy(null);
      }
    },
    [analysis, markdown]
  );

  const copyShareLink = useCallback(async () => {
    // A link only means something once the report is in storage. Without it,
    // hand over the report text instead of a URL that would 404 for whoever
    // you sent it to.
    try {
      if (!persisted) {
        await navigator.clipboard.writeText(markdown);
        toast.success("Report copied. Share links need storage, so the text went to the clipboard.");
        return;
      }
      await navigator.clipboard.writeText(`${window.location.origin}/r/${analysis.id}`);
      toast.success("Share link copied");
    } catch {
      toast.error("Could not copy to the clipboard.");
    }
  }, [analysis.id, markdown, persisted]);

  return (
    <div className="flex flex-col gap-[1rem]">
      {/* The answer first. Everything below it is the working. */}
      <VerdictBanner
        verdict={verdict}
        onJump={verdict.claim ? () => jumpTo(verdict.claim!.ref) : undefined}
      />

      {/* The title lives in the thread row above, so the report opens straight
          into what it found. */}
      <div className="flex flex-col gap-[0.75rem]">
        <div className="flex flex-wrap items-center justify-between gap-[0.5rem]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {/* One Export menu instead of four competing buttons: the
                  downloads and the share link are one job — taking this
                  report somewhere else. Run again stays visible because it
                  is the next thing a person does here, not filing. */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="outline" size="sm" aria-label="Export or share this report">
                    <Download className="h-3.5 w-3.5" /> Export
                    <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem
                    disabled={busy === "md"}
                    onSelect={() => {
                      void download("md");
                    }}
                  >
                    <FileText className="h-3.5 w-3.5" /> Markdown
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={busy === "pdf"}
                    onSelect={() => {
                      void download("pdf");
                    }}
                  >
                    <Download className="h-3.5 w-3.5" /> PDF
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={busy === "json"}
                    onSelect={() => {
                      void download("json");
                    }}
                  >
                    <FileJson className="h-3.5 w-3.5" /> JSON
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => {
                      void copyShareLink();
                    }}
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    {persisted ? "Copy share link" : "Copy report text"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              {onRerun && !readOnly && (
                <Button variant="outline" size="sm" onClick={onRerun} disabled={rerunBusy}>
                  {rerunBusy ? <RotateCw className="h-3.5 w-3.5 animate-spin" /> : <RotateCw className="h-3.5 w-3.5" />}
                  Run again
                </Button>
              )}
              {/* Deleting is the only irreversible action on the page, so it
                  stays a named control that asks first — set apart from the
                  Export menu rather than another filing option. */}
              {onDelete && (
                <DeleteButton
                  tile={26}
                  className="rounded-[0.375rem]"
                  onConfirm={onDelete}
                  onCancel={() => undefined}
                />
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-[0.5em] text-[0.75rem] text-ink-3">
            <Badge variant="load">{counts.load} load-bearing</Badge>
            <Badge variant="structural">{counts.structural} structural</Badge>
            <Badge variant="light">{counts.light} light</Badge>
            <span className="mx-[0.25em] h-3 w-px bg-[var(--to-border)]" aria-hidden />
            <span>{counts.fact} fact</span>
            <span>·</span>
            <span>{counts.guess} guess</span>
            <span>·</span>
            <span>{counts.unverified} unverified</span>
            {counts.contradicted > 0 && (
              <>
                <span>·</span>
                <span className="text-[var(--lb-load)]">{counts.contradicted} contradicted</span>
              </>
            )}
            <span className="ml-auto flex items-center gap-1.5">
              <LinkIcon className="h-3 w-3" />
              {persisted ? "saved" : "this device"}
            </span>
          </div>
        </div>
      </div>

      <Checksum claims={analysis.claims} />

      {analysis.notes.length > 0 && (
        <div className="rounded-[var(--to-radius)] border border-[var(--lb-structural)]/40 bg-[var(--lb-structural-soft)] px-[0.75rem] py-[0.5rem]">
          <p className="lb-label text-[0.6875rem] text-[var(--lb-structural)]">Notes</p>
          <ul className="mt-[0.375rem] flex flex-col gap-[0.25rem] text-[0.8125rem] leading-[1.5] text-ink-2">
            {analysis.notes.map((note) => (
              <li key={note}>— {note}</li>
            ))}
          </ul>
        </div>
      )}

      {previous && (
        <div className="flex flex-col gap-[0.5rem]">
          <RunDiff base={previous} latest={analysis} />
        </div>
      )}

      {/* Ranked list is not a tab any more: it is the report. The other views
          were peers of it, which told a newcomer there were five answers. */}
      <div className="flex flex-col gap-[0.75rem]">
        <p className="lb-hint text-[0.75rem]">Ranked by impact × uncertainty.</p>
        <ProgressPanel analysis={analysis} />
        <div id={`claim-${analysis.claims[0]?.ref ?? "none"}`} aria-hidden />
        <details className="group/chart">
          <summary className="cursor-pointer list-none text-[0.75rem] text-ink-3 hover:text-foreground">
            Where the weight sits
          </summary>
          <div className="pt-[0.5rem]">
            <PriorityChart claims={analysis.claims} />
          </div>
        </details>
        {analysis.claims.map((claim) => (
          <div key={claim.id} id={`claim-${claim.ref}`}>
            <ClaimCard
              claim={claim}
              claims={analysis.claims}
              onOutcome={onOutcome}
              canRecord={persisted}
            />
          </div>
        ))}
      </div>

      <details className="group/views rounded-[var(--to-radius)] border border-[var(--to-border)]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-[0.5rem] px-[0.875rem] py-[0.625rem] text-[0.8125rem] text-ink-2 hover:text-foreground">
          <span>Other views</span>
          <span className="text-[0.6875rem] text-ink-3">dependency map · pre-mortem · report text</span>
        </summary>
        <div className="border-t border-[var(--to-border)] px-[0.875rem] pb-[0.875rem]">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList variant="line">
          <TabsTrigger value="graph">Dependency map</TabsTrigger>
          <TabsTrigger value="premortem">Pre-mortem</TabsTrigger>
          {mirofish && <TabsTrigger value="simulate">Simulate</TabsTrigger>}
          <TabsTrigger value="markdown">Report text</TabsTrigger>
        </TabsList>

        <TabsContent value="graph">
          <DependencyGraph claims={analysis.claims} onFocus={focusClaim} />
        </TabsContent>

        <TabsContent value="premortem" className="flex flex-col gap-3">
          {analysis.failureModes.length === 0 ? (
            <p className="lb-hint text-[0.875rem]">No pre-mortem for this run.</p>
          ) : (
            analysis.failureModes.map((mode, i) => {
              const claim = analysis.claims.find((c) => c.ref === mode.claimRef);
              return (
                <Card key={`${mode.claimRef}-${i}`} className="gap-[0.5rem] rounded-[var(--to-radius)] border-border bg-transparent py-[0.875rem]">
                  <CardHeader>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          mode.likelihood === "high"
                            ? "contradicted"
                            : mode.likelihood === "medium"
                              ? "guess"
                              : "fact"
                        }
                      >
                        {mode.likelihood} likelihood
                      </Badge>
                      {claim && (
                        <Badge variant="outline" className="max-w-full truncate">
                          maps to {claim.ref}: {claim.claim}
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="mt-1 text-[0.9375rem] leading-[1.6] font-normal">
                      {mode.scenario}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-[0.8125rem] text-ink-2">
                      <span className="font-semibold text-foreground">First sign </span>
                      {mode.earlyWarning}
                    </p>
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        {/* Beside the report, never inside it: this tab produces predictions,
            and a prediction is not something the report can hold. */}
        {mirofish && (
          <TabsContent value="simulate">
            <ResearchPanel claims={analysis.claims} />
          </TabsContent>
        )}

        <TabsContent value="markdown">
          <div className="relative">
            <pre className="lb-mono max-h-[32rem] overflow-auto rounded-[var(--to-radius)] border border-border p-[0.75rem] text-[0.75rem] leading-[1.6] text-ink-2 whitespace-pre-wrap">
              {markdown}
            </pre>
            <Button
              size="sm"
              variant="outline"
              className="absolute right-3 top-3"
              onClick={async () => {
                await navigator.clipboard.writeText(markdown);
                toast.success("Markdown copied");
              }}
            >
              Copy
            </Button>
          </div>
        </TabsContent>
      </Tabs>
        </div>
      </details>

      <p className="border-t border-border pt-[0.75rem] text-[0.75rem] leading-[1.5] text-ink-3">
        {readOnly
          ? "Shared report. Test results are the owner's, and they update here."
          : persisted
            ? "Saved. Delete it any time."
            : "On this device only."}
      </p>
    </div>
  );
}

function slug(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "load-bearing-report"
  );
}

/** Small helper so the empty state and the report share one status vocabulary. */
export function StatusLegend() {
  return (
    <div className="flex flex-wrap items-center gap-[0.375em]">
      {(["fact", "guess", "unverified", "contradicted"] as const).map((status) => (
        <StatusBadge key={status} status={status} />
      ))}
    </div>
  );
}

export { bandLabel };

/**
 * What in this report has actually been checked, in one line.
 *
 * Three numbers that are easy to conflate and shouldn't be: how many claims are
 * quotes from the plan, how many are paraphrases dressed as quotes, and how many
 * had two scoring runs disagree. A reader should be able to see the shape of the
 * evidence before reading a single claim.
 */
function Checksum({ claims }: { claims: Claim[] }) {
  const verbatim = claims.filter((c) => c.sourceStatus === "verbatim").length;
  const paraphrase = claims.filter((c) => c.sourceStatus === "paraphrase").length;
  const implied = claims.filter((c) => c.source === "implied").length;
  const disagreed = claims.filter((c) => c.audit).length;
  const untested = claims.filter((c) => !c.outcome).length;

  const parts: { label: string; value: number; warn?: boolean }[] = [
    { label: "quoted", value: verbatim },
    { label: "paraphrased", value: paraphrase, warn: paraphrase > 0 },
    { label: "implied", value: implied },
    { label: "scoring runs disagreed", value: disagreed, warn: disagreed > 0 },
    { label: "untested", value: untested, warn: untested > 0 },
  ].filter((part) => part.value > 0);

  if (parts.length === 0) return null;

  return (
    <p className="flex flex-wrap items-baseline gap-x-[0.75rem] gap-y-[0.25rem] text-[0.75rem] text-ink-3">
      {parts.map((part) => (
        <span key={part.label} className="flex items-baseline gap-[0.25rem]">
          <span
            className={`lb-mono tabular-nums ${part.warn ? "text-[var(--to-warning)]" : "text-ink-2"}`}
          >
            {part.value}
          </span>
          {part.label}
        </span>
      ))}
    </p>
  );
}
