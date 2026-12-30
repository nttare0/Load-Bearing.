"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FileDiff,
  FileText,
  GitMerge,
  GitPullRequest,
  GitPullRequestClosed,
  KeyRound,
  LayoutGrid,
  MessageSquare,
  PanelRightClose,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import { markFor } from "@/components/icons/marks";
import {
  GITHUB_REPO_URL,
  relativeTime,
  VERCEL_PROJECT_URL,
  type PullRequestRow,
  type PullTotals,
} from "@/lib/github";

/**
 * The right-hand panel: what this repo is doing, what this workspace holds,
 * and what this deployment is running on.
 *
 * Every block here answers a live question, or it would not be on the
 * panel:
 *
 * - **Diff** lists this repository's pull requests via `/api/pulls` — the
 *   server-side hop, because the browser-direct fetch proved fragile in
 *   the wild. Counts in the header, a refresh that re-asks, relative
 *   times on the rows, and an honest error when GitHub is unreachable.
 * - **Checks** reads `/api/health` (model, storage, skills) and links to
 *   the Settings sections that change those answers.
 * - **This workspace** counts what the open chat actually holds.
 * - **Connectors** names GitHub and Vercel with a live dot each — GitHub
 *   is simply "did the pull list load", Vercel "did the health check" —
 *   and links out to the repo and the project.
 *
 * On wide screens it sits beside the thread, sticky, and the choice to
 * hide it is remembered. Below `xl` there is no room beside a 46rem
 * thread, so it becomes a drawer instead: off-canvas until the top bar's
 * Panel button opens it over a backdrop, closed by the backdrop, the
 * Escape key, or its own Close button. The top padding clears the
 * workspace's fixed header, which overlays this column on a new chat,
 * and there is no divider line down its left edge on desktop — the
 * cards' own borders are enough.
 *
 * The "This workspace" card fades while the chat is empty: a brand-new
 * chat has nothing to count, and three zeroes at full strength read as
 * three facts. Hovering brings it back; the counts never change.
 */

type Tab = "diff" | "checks";

type Loading<T> =
  | { status: "loading" }
  | { status: "ok"; value: T }
  | { status: "error" };

interface PullsAnswer {
  pulls: PullRequestRow[];
  /** Repository totals from GitHub search, or null when unread — absent, never invented. */
  counts: PullTotals | null;
}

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

function Dot({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`size-1.5 shrink-0 rounded-full ${on ? "bg-[var(--to-success)]" : "bg-[var(--to-ink-3)]"}`}
    />
  );
}

function CheckRow({ label, value, on }: { label: string; value: string; on: boolean }) {
  return (
    <div className="flex items-center gap-2 px-3 py-[0.375rem] text-xs">
      <Dot on={on} />
      <span className="text-[var(--to-ink-2)]">{label}</span>
      <span className="ml-auto truncate font-medium text-[var(--to-ink)]" title={value}>
        {value}
      </span>
    </div>
  );
}

function StatRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-2.5 px-3 py-[0.375rem] text-xs">
      <span className="shrink-0 text-[var(--to-ink-3)]" aria-hidden>
        {icon}
      </span>
      <span className="text-[var(--to-ink-2)]">{label}</span>
      <span className="ml-auto font-medium text-[var(--to-ink)] tabular-nums">{value}</span>
    </div>
  );
}

export function SidePanel({
  reports,
  plans,
  messages,
  onHide,
  mobileOpen = false,
  onCloseMobile,
}: {
  /** Reports held by the open chat. */
  reports: number;
  /** Plans tracked in this browser, across chats. */
  plans: number;
  /** Messages in the open chat. */
  messages: number;
  /** Hides the panel; the top bars carry the button that brings it back. */
  onHide?: () => void;
  /** Below `xl`: whether the drawer is open. No effect on wide screens. */
  mobileOpen?: boolean;
  /** Closes the mobile drawer (backdrop, Escape, or its Close button). */
  onCloseMobile?: () => void;
}) {
  const [tab, setTab] = useState<Tab>("diff");
  const [changesOpen, setChangesOpen] = useState(true);
  const [pulls, setPulls] = useState<Loading<PullsAnswer>>({ status: "loading" });
  const [health, setHealth] = useState<Loading<Health>>({ status: "loading" });

  const loadPulls = useCallback(() => {
    setPulls({ status: "loading" });
    fetch("/api/pulls")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((value: PullsAnswer) => setPulls({ status: "ok", value }))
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

  // The mobile drawer is a modal-ish layer: Escape closes it, like the
  // backdrop click. Wide screens never see this.
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseMobile?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  const tabClass = (active: boolean) =>
    `flex-1 rounded-[calc(var(--to-radius-sm)-2px)] py-[3px] text-center text-xs transition-colors ${
      active
        ? "bg-[var(--to-surface)] font-medium text-[var(--to-ink)] shadow-sm"
        : "text-[var(--to-ink-3)] hover:text-[var(--to-ink-2)]"
    }`;

  const countsLine =
    pulls.status === "ok" && pulls.value.counts
      ? `${pulls.value.counts.open} open · ${pulls.value.counts.merged} merged`
      : null;

  const workspaceEmpty = messages === 0 && reports === 0;

  const cardClass =
    "rounded-[var(--to-radius)] border border-[var(--to-border)] bg-[var(--to-surface)] p-1.5";

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close the side panel"
          onClick={onCloseMobile}
          className="fixed inset-0 z-30 cursor-pointer bg-black/40 backdrop-blur-[1px] xl:hidden"
        />
      )}
      <aside
        aria-label="Repository and deployment"
        className={`fixed inset-y-0 right-0 z-40 w-[min(88vw,22rem)] overflow-y-auto overscroll-contain border-l border-[var(--to-border)] bg-[var(--to-bg)] px-3 pt-4 pb-4 shadow-2xl transition-transform duration-300 motion-reduce:transition-none xl:sticky xl:top-0 xl:h-dvh xl:w-[15.5rem] xl:shrink-0 xl:border-l-0 xl:bg-transparent xl:px-2.5 xl:pt-[3.75rem] xl:pb-2.5 xl:shadow-none xl:transition-none ${
          mobileOpen ? "translate-x-0" : "invisible translate-x-full"
        } xl:visible xl:translate-x-0`}
      >
      <div className="flex flex-col gap-2.5">
        {/* Mobile drawer header: the desktop column's top offset exists to
            clear the fixed workspace header; the drawer overlays it, so it
            carries its own title instead of inheriting that empty gap. */}
        {onCloseMobile && (
          <div className="flex items-center justify-between gap-3 px-1 pt-1 pb-2.5 xl:hidden">
            <div className="min-w-0">
              <h2 className="text-[0.9375rem] font-medium text-[var(--to-ink)]">Panel</h2>
              <p className="truncate text-xs text-[var(--to-ink-3)]">Pull requests, checks, this workspace</p>
            </div>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close the side panel"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--to-border)] bg-[var(--to-surface)] px-2.5 py-[5px] text-xs font-medium text-[var(--to-ink-2)] shadow-sm transition-colors hover:bg-[var(--to-surface-2)] hover:text-[var(--to-ink)]"
            >
              <X size={13} aria-hidden /> Close
            </button>
          </div>
        )}
        {onHide && (
          <div className="hidden justify-end xl:flex">
            <button
              type="button"
              onClick={() => (mobileOpen ? onCloseMobile?.() : onHide())}
              aria-label={mobileOpen ? "Close the side panel" : "Hide the side panel"}
              title={mobileOpen ? "Close panel" : "Hide panel"}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--to-border)] bg-[var(--to-surface)] px-2 py-[3px] text-xs font-medium text-[var(--to-ink-2)] shadow-sm transition-colors hover:bg-[var(--to-surface-2)] hover:text-[var(--to-ink)]"
            >
              <PanelRightClose size={13} aria-hidden />
              {mobileOpen ? "Close" : "Hide"}
            </button>
          </div>
        )}
        {/* ---- Diff / Checks -------------------------------------------- */}
        <section className={cardClass}>
          <div
            role="tablist"
            aria-label="Panel"
            className="flex gap-1 rounded-[var(--to-radius-sm)] bg-[var(--to-surface-2)] p-1"
          >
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
              <div className="flex items-center">
                <button
                  type="button"
                  aria-expanded={changesOpen}
                  onClick={() => setChangesOpen((open) => !open)}
                  className="flex min-w-0 flex-1 flex-col gap-[2px] rounded-[var(--to-radius-sm)] px-2 py-2 text-left text-[0.8125rem] text-[var(--to-ink)] transition-colors hover:bg-[var(--to-surface-2)]"
                >
                  <span className="flex w-full items-center gap-2">
                    <FileDiff size={16} className="shrink-0 text-[var(--to-ink-3)]" aria-hidden />
                    <span className="min-w-0 flex-1 truncate">View all changes</span>
                    <ChevronRight
                      size={16}
                      aria-hidden
                      className={`shrink-0 text-[var(--to-ink-3)] transition-transform ${changesOpen ? "rotate-90" : ""}`}
                    />
                  </span>
                  {countsLine && (
                    <span className="pl-6 text-[11px] leading-tight text-[var(--to-ink-3)]">{countsLine}</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={loadPulls}
                  aria-label="Refresh the pull request list"
                  title="Refresh"
                  className="mr-1 shrink-0 rounded-[var(--to-radius-sm)] p-1.5 text-[var(--to-ink-3)] transition-colors hover:bg-[var(--to-surface-2)] hover:text-[var(--to-ink)]"
                >
                  <RefreshCw size={14} aria-hidden />
                </button>
              </div>

              {changesOpen && (
                <div className="border-t border-[var(--to-border)] pt-1">
                  {pulls.status === "loading" && (
                    <p className="px-2 py-3 text-xs text-[var(--to-ink-3)]">
                      Loading pull requests…
                    </p>
                  )}
                  {pulls.status === "error" && (
                    <div className="px-2 py-3">
                      <p className="text-xs text-[var(--to-ink-2)]">
                        Couldn&apos;t reach GitHub to list pull requests.
                      </p>
                      <button
                        type="button"
                        onClick={loadPulls}
                        className="mt-1.5 text-xs font-medium text-[var(--to-accent)] hover:underline"
                      >
                        Try again
                      </button>
                    </div>
                  )}
                  {pulls.status === "ok" && pulls.value.pulls.length === 0 && (
                    <p className="px-2 py-3 text-xs text-[var(--to-ink-3)]">
                      No pull requests yet.
                    </p>
                  )}
                  {pulls.status === "ok" &&
                    pulls.value.pulls.map((pr) => (
                      <a
                        key={pr.number}
                        href={pr.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-start gap-2 rounded-[var(--to-radius-sm)] px-2 py-[0.375rem] text-xs transition-colors hover:bg-[var(--to-surface-2)]"
                        title={pr.title}
                      >
                        <span className="pt-px">
                          <PullIcon state={pr.state} />
                        </span>
                        <span className="shrink-0 font-medium text-[var(--to-ink)]">
                          PR #{pr.number}
                        </span>
                        <span className="min-w-0 flex-1 leading-snug text-[var(--to-ink-3)] line-clamp-2">
                          {pr.title}
                        </span>
                        <span className="shrink-0 pt-px text-xs text-[var(--to-ink-3)]">
                          {relativeTime(pr.updatedAt)}
                        </span>
                      </a>
                    ))}
                  <a
                    href={`${GITHUB_REPO_URL}/pulls`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 flex items-center gap-1.5 border-t border-[var(--to-border)] px-2 pt-2 pb-1 text-xs text-[var(--to-ink-2)] transition-colors hover:text-[var(--to-ink)]"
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
                <p className="px-3 py-3 text-xs text-[var(--to-ink-3)]">
                  Checking this deployment…
                </p>
              )}
              {health.status === "error" && (
                <div className="px-3 py-3">
                  <p className="text-xs text-[var(--to-ink-2)]">
                    Couldn&apos;t reach the health check.
                  </p>
                  <button
                    type="button"
                    onClick={loadHealth}
                    className="mt-1.5 text-xs font-medium text-[var(--to-accent)] hover:underline"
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
                  <div className="mt-1 flex items-center justify-between border-t border-[var(--to-border)] px-3 pt-2 pb-1">
                    <span className="text-xs text-[var(--to-ink-3)]">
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
                      title="Refresh"
                      className="rounded-[var(--to-radius-sm)] p-1 text-[var(--to-ink-3)] transition-colors hover:bg-[var(--to-surface-2)] hover:text-[var(--to-ink)]"
                    >
                      <RefreshCw size={14} aria-hidden />
                    </button>
                  </div>
                </>
              )}

              <div className="mt-1 border-t border-[var(--to-border)] pt-1">
                <Link
                  href="/settings"
                  className="flex items-center gap-2.5 rounded-[var(--to-radius-sm)] px-2.5 py-1.5 text-xs text-[var(--to-ink-2)] transition-colors hover:bg-[var(--to-surface-2)] hover:text-[var(--to-ink)]"
                >
                  <KeyRound size={14} className="shrink-0 text-[var(--to-ink-3)]" aria-hidden />
                  <span className="flex-1">Model settings</span>
                  <ChevronRight size={14} className="shrink-0 text-[var(--to-ink-3)]" aria-hidden />
                </Link>
                <Link
                  href="/settings"
                  className="flex items-center gap-2.5 rounded-[var(--to-radius-sm)] px-2.5 py-1.5 text-xs text-[var(--to-ink-2)] transition-colors hover:bg-[var(--to-surface-2)] hover:text-[var(--to-ink)]"
                >
                  <LayoutGrid size={14} className="shrink-0 text-[var(--to-ink-3)]" aria-hidden />
                  <span className="flex-1">Connector settings</span>
                  <ChevronRight size={14} className="shrink-0 text-[var(--to-ink-3)]" aria-hidden />
                </Link>
              </div>
            </div>
          )}
        </section>

        {/* ---- This workspace -------------------------------------------- */}
        <section
          className={`${cardClass} transition-opacity duration-300 ${workspaceEmpty ? "opacity-45 hover:opacity-100" : ""}`}
          aria-label="This workspace"
        >
          <h2 className="px-2 pt-1 pb-1.5 text-[0.8125rem] text-[var(--to-ink-2)]">This workspace</h2>
          <StatRow icon={<FileText size={14} />} label="Reports in this chat" value={reports} />
          <StatRow icon={<MessageSquare size={14} />} label="Messages" value={messages} />
          <StatRow icon={<ClipboardList size={14} />} label="Plans tracked" value={plans} />
        </section>

        {/* ---- Connectors ------------------------------------------------ */}
        <section className={cardClass}>
          <div className="flex items-center justify-between px-2 pt-1 pb-1.5">
            <h2 className="text-[0.8125rem] text-[var(--to-ink-2)]">Connectors</h2>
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
            className="flex items-center gap-2.5 rounded-[var(--to-radius-sm)] px-2 py-1.5 text-[0.8125rem] text-[var(--to-ink)] transition-colors hover:bg-[var(--to-surface-2)]"
          >
            <GithubMark size={16} className="shrink-0" />
            <span className="flex-1">GitHub</span>
            <span className="min-w-0 truncate text-xs text-[var(--to-ink-3)]" title="nttare0/Load-Bearing.">nttare0/Load-Bearing.</span>
            <Dot on={pulls.status === "ok"} />
          </a>
          <a
            href={VERCEL_PROJECT_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2.5 rounded-[var(--to-radius-sm)] px-2 py-1.5 text-[0.8125rem] text-[var(--to-ink)] transition-colors hover:bg-[var(--to-surface-2)]"
          >
            <VercelMark size={16} className="shrink-0" />
            <span className="flex-1">Vercel</span>
            <span className="truncate text-xs text-[var(--to-ink-3)]" title="load-bearing">load-bearing</span>
            <Dot on={health.status === "ok"} />
          </a>
        </section>
      </div>
      </aside>
    </>
  );
}
