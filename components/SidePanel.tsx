"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  ExternalLink,
  FileDiff,
  GitMerge,
  GitPullRequest,
  GitPullRequestClosed,
  Plus,
  RefreshCw,
} from "lucide-react";
import { markFor } from "@/components/icons/marks";
import {
  fetchPulls,
  GITHUB_REPO_URL,
  VERCEL_PROJECT_URL,
  type PullRequestRow,
} from "@/lib/github";

/**
 * The right-hand panel: what this repo is doing, and what this deployment is
 * running on.
 *
 * Two tabs, mirroring the shape readers know from an agent session. **Diff**
 * lists this repository's pull requests, read live from the GitHub API —
 * merged in purple, open in green, the way GitHub itself draws them.
 * **Checks** reads `/api/health`: the model, the store, and the skills this
 * deployment actually has, with a refresh that really re-asks.
 *
 * Below the tabs, the Connectors card: the two services this deployment
 * stands on, linking out to the repo and the Vercel project, with the "+"
 * going to Settings — the one place connector facts are managed.
 *
 * Wide screens only. Under `xl` there is no room beside a 46rem thread, and
 * a panel that squeezed the conversation would be worse than none.
 */

type Tab = "diff" | "checks";

type Loading<T> =
  | { status: "loading" }
  | { status: "ok"; value: T }
  | { status: "error" };

interface Health {
  ai?: "configured" | "demo";
  provider?: string | null;
  model?: string | null;
  storage?: string | null;
  skills?: { mirofish?: boolean };
  time?: string;
}

const GithubMark = markFor("github");
const VercelMark = markFor("vercel");

function PullIcon({ state }: { state: PullRequestRow["state"] }) {
  if (state === "merged") return <GitMerge size={14} className="shrink-0 text-[#8250df]" aria-hidden />;
  if (state === "open") return <GitPullRequest size={14} className="shrink-0 text-emerald-600" aria-hidden />;
  return <GitPullRequestClosed size={14} className="shrink-0 text-[var(--to-ink-3)]" aria-hidden />;
}

function CheckRow({
  label,
  value,
  on,
}: {
  label: string;
  value: string;
  on: boolean;
}) {
  return (
    <div className="flex items-center gap-2 px-3 py-[0.45rem] text-[0.8125rem]">
      <span
        aria-hidden
        className={`size-1.5 shrink-0 rounded-full ${on ? "bg-[var(--to-success)]" : "bg-[var(--to-ink-3)]"}`}
      />
      <span className="text-[var(--to-ink-2)]">{label}</span>
      <span className="ml-auto truncate font-medium text-[var(--to-ink)]" title={value}>
        {value}
      </span>
    </div>
  );
}

export function SidePanel() {
  const [tab, setTab] = useState<Tab>("diff");
  const [changesOpen, setChangesOpen] = useState(true);
  const [pulls, setPulls] = useState<Loading<PullRequestRow[]>>({ status: "loading" });
  const [health, setHealth] = useState<Loading<Health>>({ status: "loading" });

  const loadPulls = useCallback(() => {
    setPulls({ status: "loading" });
    fetchPulls()
      .then((value) => setPulls({ status: "ok", value }))
      .catch(() => setPulls({ status: "error" }));
  }, []);

  const loadHealth = useCallback(() => {
    setHealth({ status: "loading" });
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((value: Health) => setHealth({ status: "ok", value }))
      .catch(() => setHealth({ status: "error" }));
  }, []);

  useEffect(() => {
    loadPulls();
    loadHealth();
  }, [loadPulls, loadHealth]);

  const tabClass = (active: boolean) =>
    `flex-1 rounded-[calc(var(--to-radius-sm)-2px)] py-1 text-center text-[0.8125rem] transition-colors ${
      active
        ? "bg-[var(--to-surface)] font-medium text-[var(--to-ink)] shadow-sm"
        : "text-[var(--to-ink-3)] hover:text-[var(--to-ink-2)]"
    }`;

  return (
    <aside
      aria-label="Repository and deployment"
      className="sticky top-0 hidden h-dvh w-[19rem] shrink-0 overflow-y-auto border-l border-[var(--to-line)] px-3 py-3 xl:block"
    >
      <div className="flex flex-col gap-3">
        {/* ---- Diff / Checks -------------------------------------------- */}
        <section className="rounded-[var(--to-radius)] border border-[var(--to-line)] bg-[var(--to-surface)] p-2">
          <div role="tablist" aria-label="Panel" className="flex gap-1 rounded-[var(--to-radius-sm)] bg-[var(--to-surface-2)] p-1">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "diff"}
              className={tabClass(tab === "diff")}
              onClick={() => setTab("diff")}
            >
              Diff
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "checks"}
              className={tabClass(tab === "checks")}
              onClick={() => setTab("checks")}
            >
              Checks
            </button>
          </div>

          {tab === "diff" ? (
            <div className="pt-1">
              <button
                type="button"
                aria-expanded={changesOpen}
                onClick={() => setChangesOpen((open) => !open)}
                className="flex w-full items-center gap-2 rounded-[var(--to-radius-sm)] px-2 py-2 text-left text-sm text-[var(--to-ink)] transition-colors hover:bg-[var(--to-surface-2)]"
              >
                <FileDiff size={16} className="shrink-0 text-[var(--to-ink-3)]" aria-hidden />
                <span className="flex-1">View all changes</span>
                <ChevronRight
                  size={16}
                  aria-hidden
                  className={`shrink-0 text-[var(--to-ink-3)] transition-transform ${changesOpen ? "rotate-90" : ""}`}
                />
              </button>

              {changesOpen && (
                <div className="border-t border-[var(--to-line)] pt-1">
                  {pulls.status === "loading" && (
                    <p className="px-2 py-3 text-[0.8125rem] text-[var(--to-ink-3)]">
                      Loading pull requests from GitHub…
                    </p>
                  )}
                  {pulls.status === "error" && (
                    <div className="px-2 py-3">
                      <p className="text-[0.8125rem] text-[var(--to-ink-2)]">
                        Couldn&apos;t reach GitHub to list pull requests.
                      </p>
                      <button
                        type="button"
                        onClick={loadPulls}
                        className="mt-1.5 text-[0.8125rem] font-medium text-[var(--to-accent)] hover:underline"
                      >
                        Try again
                      </button>
                    </div>
                  )}
                  {pulls.status === "ok" && pulls.value.length === 0 && (
                    <p className="px-2 py-3 text-[0.8125rem] text-[var(--to-ink-3)]">
                      No pull requests yet.
                    </p>
                  )}
                  {pulls.status === "ok" &&
                    pulls.value.map((pr) => (
                      <a
                        key={pr.number}
                        href={pr.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 rounded-[var(--to-radius-sm)] px-2 py-[0.45rem] text-[0.8125rem] transition-colors hover:bg-[var(--to-surface-2)]"
                        title={pr.title}
                      >
                        <PullIcon state={pr.state} />
                        <span className="shrink-0 font-medium text-[var(--to-ink)]">
                          PR #{pr.number}
                        </span>
                        <span className="truncate text-[var(--to-ink-3)]">{pr.title}</span>
                      </a>
                    ))}
                  <a
                    href={`${GITHUB_REPO_URL}/pulls`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 flex items-center gap-1.5 border-t border-[var(--to-line)] px-2 pt-2 pb-1 text-[0.8125rem] text-[var(--to-ink-2)] transition-colors hover:text-[var(--to-ink)]"
                  >
                    All pull requests on GitHub
                    <ExternalLink size={12} aria-hidden />
                  </a>
                </div>
              )}
            </div>
          ) : (
            <div className="pt-1">
              {health.status === "loading" && (
                <p className="px-3 py-3 text-[0.8125rem] text-[var(--to-ink-3)]">
                  Checking this deployment…
                </p>
              )}
              {health.status === "error" && (
                <div className="px-3 py-3">
                  <p className="text-[0.8125rem] text-[var(--to-ink-2)]">
                    Couldn&apos;t reach the health check.
                  </p>
                  <button
                    type="button"
                    onClick={loadHealth}
                    className="mt-1.5 text-[0.8125rem] font-medium text-[var(--to-accent)] hover:underline"
                  >
                    Try again
                  </button>
                </div>
              )}
              {health.status === "ok" && (
                <>
                  <CheckRow
                    label="Model"
                    value={
                      health.value.model ??
                      health.value.provider ??
                      (health.value.ai === "configured" ? "configured" : "demo — no key set")
                    }
                    on={health.value.ai === "configured"}
                  />
                  <CheckRow
                    label="Storage"
                    value={health.value.storage ?? "—"}
                    on={Boolean(health.value.storage)}
                  />
                  <CheckRow
                    label="MiroFish"
                    value={health.value.skills?.mirofish ? "enabled" : "not enabled"}
                    on={Boolean(health.value.skills?.mirofish)}
                  />
                  <div className="mt-1 flex items-center justify-between border-t border-[var(--to-line)] px-3 pt-2 pb-1">
                    <span className="text-[0.8125rem] text-[var(--to-ink-3)]">
                      {health.value.time
                        ? `Checked ${new Date(health.value.time).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}`
                        : "Not checked yet"}
                    </span>
                    <button
                      type="button"
                      onClick={loadHealth}
                      aria-label="Run the checks again"
                      className="rounded-[var(--to-radius-sm)] p-1 text-[var(--to-ink-3)] transition-colors hover:bg-[var(--to-surface-2)] hover:text-[var(--to-ink)]"
                    >
                      <RefreshCw size={14} aria-hidden />
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* ---- Connectors ------------------------------------------------ */}
        <section className="rounded-[var(--to-radius)] border border-[var(--to-line)] bg-[var(--to-surface)] p-2">
          <div className="flex items-center justify-between px-2 pt-1 pb-1.5">
            <h2 className="text-sm text-[var(--to-ink-2)]">Connectors</h2>
            <Link
              href="/settings"
              aria-label="Open connector settings"
              title="Connector settings live in Settings"
              className="rounded-[var(--to-radius-sm)] p-1 text-[var(--to-ink-3)] transition-colors hover:bg-[var(--to-surface-2)] hover:text-[var(--to-ink)]"
            >
              <Plus size={16} aria-hidden />
            </Link>
          </div>

          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2.5 rounded-[var(--to-radius-sm)] px-2 py-2 text-sm text-[var(--to-ink)] transition-colors hover:bg-[var(--to-surface-2)]"
          >
            <GithubMark size={16} className="shrink-0" />
            <span className="flex-1">GitHub</span>
            <span className="truncate text-xs text-[var(--to-ink-3)]">nttare0/Load-Bearing.</span>
          </a>
          <a
            href={VERCEL_PROJECT_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2.5 rounded-[var(--to-radius-sm)] px-2 py-2 text-sm text-[var(--to-ink)] transition-colors hover:bg-[var(--to-surface-2)]"
          >
            <VercelMark size={16} className="shrink-0" />
            <span className="flex-1">Vercel</span>
            <span className="truncate text-xs text-[var(--to-ink-3)]">load-bearing</span>
          </a>
        </section>
      </div>
    </aside>
  );
}
