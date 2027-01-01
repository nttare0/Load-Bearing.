"use client";

import { useCallback } from "react";
import Link from "next/link";
import { toast } from "@/components/ui/toaster";
import { Report } from "@/components/Report";
import type { Analysis } from "@/lib/schema";

/**
 * Read-only view of a saved analysis. No delete, no test recording — the
 * person who ran it owns those actions.
 *
 * The context strip above the report says whose it is and what state it is
 * in before the report starts, instead of leaving that to be discovered by
 * clicking a control that answers with a toast.
 */
export function SharedReport({ analysis }: { analysis: Analysis }) {
  const noop = useCallback(() => {
    toast("This is a shared, read-only report.");
  }, []);

  return (
    <div className="flex flex-col gap-[1rem]">
      <div className="flex flex-wrap items-center gap-x-[0.75rem] gap-y-[0.375rem] rounded-[var(--to-radius)] border border-[var(--to-border)] bg-[var(--to-surface)] px-[0.875rem] py-[0.625rem] text-[0.8125rem]">
        <span className="rounded-[var(--to-radius-pill)] bg-[var(--to-surface-2)] px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-medium text-ink-2">
          Shared report
        </span>
        <p className="min-w-0 text-ink-3">
          <span className="font-medium text-foreground">{analysis.title}</span>
          {" · "}
          {analysis.claims.length} claims
          {analysis.run ? ` · run ${analysis.run}` : ""}
          {" · read-only — the owner's test results update here."}
        </p>
        <Link
          href="/"
          className="ml-auto shrink-0 font-medium text-[var(--to-accent)] underline-offset-4 hover:underline"
        >
          Check your own plan
        </Link>
      </div>

      <Report analysis={analysis} persisted readOnly onDelete={undefined} onOutcome={noop} />
    </div>
  );
}
