"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  CircleCheck,
  FileText,
  FolderOpen,
  Layers,
  Mail,
  NotebookPen,
  Plus,
  Presentation,
  Search,
  Table2,
  type LucideIcon,
} from "lucide-react";
import { markFor, markForProvider, type MarkName } from "@/components/icons/marks";

/**
 * A connection, as a fact rather than a claim.
 *
 * `on` is what earns the check, and it must come from something the app can
 * actually observe — the repo link it ships, the host it is served from, a key
 * the server reported. A row that guesses is worse than a row that is grey.
 */
export type Connector = {
  id: string;
  /** What it is: GitHub, Supabase, Gemini… */
  label: string;
  /** What role it plays here — source, hosting, model, storage. Shown as the
   *  row's title so the detail column stays free for the concrete value. */
  role: string;
  /** The concrete detail — a repo, a host, a model name, "this device". */
  detail: string;
  on: boolean;
  /** Optional mark override; otherwise derived from `id`. */
  mark?: MarkName;
};

/**
 * Apps Composio Connect can put behind the harness, presented the way
 * connector pickers usually are: a card, a name, one honest line about
 * what connecting it buys. Connecting itself happens through Act — the
 * "+" sends "Connect X" to the composer, where the planner proposes the
 * connection step against live schemas and the person approves it.
 */
export type ComposioApp = { slug: string; name: string; blurb: string; icon: LucideIcon };

export const COMPOSIO_APPS: ComposioApp[] = [
  { slug: "drive", name: "Drive", blurb: "Find and manage files in Google Drive.", icon: FolderOpen },
  { slug: "googledocs", name: "Docs", blurb: "Create, read, and edit Google Docs.", icon: FileText },
  { slug: "notion", name: "Notion", blurb: "Look up your documents.", icon: NotebookPen },
  { slug: "gmail", name: "Gmail", blurb: "Connect your email account.", icon: Mail },
  { slug: "linear", name: "Linear", blurb: "Track issues, projects, and cycles.", icon: Layers },
  { slug: "googlecalendar", name: "Calendar", blurb: "Connect your Google Calendar.", icon: CalendarDays },
  { slug: "googleslides", name: "Slides", blurb: "Read and edit slides in your presentations.", icon: Presentation },
  { slug: "googlesheets", name: "Sheets", blurb: "Read, edit, and format your spreadsheets.", icon: Table2 },
];

const CARD_CLASS =
  "flex min-h-[6.25rem] flex-col gap-[0.375rem] rounded-[0.625rem] border border-[var(--to-border)] bg-[var(--to-surface)] p-[0.875rem] transition-colors hover:border-[var(--to-border-strong)]";

/**
 * The connectors section, as a searchable card grid.
 *
 * Two kinds of card, kept visually distinct because they are different
 * kinds of fact:
 *
 *   - Deployment connectors (the `useConnectors` list) are states this
 *     server reported. A connected one earns the green check; there is no
 *     toggle, because there is nothing a visitor can toggle — the repo,
 *     the host, the key and the store are the operator's facts.
 *   - Composio apps are connectable on demand. Their "+" does not flip a
 *     local switch pretending to connect anything: it hands the goal to
 *     the composer ("Connect Gmail to my apps"), where the harness
 *     proposes the real connection step for approval. Until then their
 *     state here is honestly unknown, so no check is drawn.
 *
 * Nothing here reads the network; the caller passes what it knows.
 */
export function ConnectorCards({
  connectors,
  onConnectApp,
  note,
}: {
  connectors: Connector[];
  onConnectApp?: (app: ComposioApp) => void;
  note?: string | null;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const matches = (text: string) => !q || text.toLowerCase().includes(q);

  const visibleConnectors = useMemo(
    () => connectors.filter((c) => matches(`${c.label} ${c.role} ${c.detail}`)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [connectors, q]
  );
  const visibleApps = useMemo(
    () => COMPOSIO_APPS.filter((a) => matches(`${a.name} ${a.blurb}`)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [q]
  );
  const empty = visibleConnectors.length === 0 && visibleApps.length === 0;

  return (
    <div className="flex flex-col gap-[0.75rem]">
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute left-[0.625rem] top-1/2 size-4 -translate-y-1/2 text-ink-3"
        />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search connectors"
          aria-label="Search connectors"
          className="h-[2.5rem] w-full rounded-[0.5rem] border border-[var(--to-border)] bg-[var(--to-surface-2)] pl-[2.25rem] pr-[0.625rem] text-[0.8125rem] text-foreground outline-none placeholder:text-ink-3 focus:border-[var(--to-border-strong)]"
        />
      </div>

      {empty ? (
        <p className="text-[0.8125rem] text-ink-3">
          No connectors match “{query.trim()}”.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-[0.75rem] sm:grid-cols-2">
          {visibleConnectors.map((connector) => {
            const Mark = markFor(connector.mark ?? markForProvider(connector.id));
            return (
              <div key={connector.id} title={connector.role} className={CARD_CLASS}>
                <div className="flex items-start justify-between gap-[0.5rem]">
                  <span className="flex size-5 items-center justify-center text-ink-2">
                    <Mark size={18} />
                  </span>
                  {connector.on ? (
                    <CircleCheck
                      aria-label={`${connector.label} connected`}
                      className="size-[1.125rem] shrink-0 text-[var(--to-success)]"
                    />
                  ) : (
                    <span
                      aria-label={`${connector.label} not connected`}
                      className="mt-[0.3125rem] size-[0.375rem] shrink-0 rounded-full border border-[var(--to-border-strong)]"
                    />
                  )}
                </div>
                <p className="flex items-center gap-[0.25rem] text-[0.9375rem] font-medium text-foreground">
                  {connector.label}
                  {connector.on && (
                    <Check aria-hidden className="size-3 shrink-0 text-[var(--to-success)]" />
                  )}
                </p>
                <p className="text-[0.8125rem] leading-[1.45] text-ink-3">{connector.detail}</p>
              </div>
            );
          })}

          {visibleApps.map((app) => {
            const Icon = app.icon;
            return (
              <div key={app.slug} className={CARD_CLASS}>
                <div className="flex items-start justify-between gap-[0.5rem]">
                  <Icon aria-hidden className="size-5 text-ink-2" />
                  <button
                    type="button"
                    onClick={() => onConnectApp?.(app)}
                    aria-label={`Connect ${app.name}`}
                    title={`Connect ${app.name}`}
                    className="-mr-[0.25rem] -mt-[0.25rem] rounded-full p-[0.25rem] text-ink-3 transition-colors hover:bg-[var(--to-surface-2)] hover:text-foreground"
                  >
                    <Plus aria-hidden className="size-[1.125rem]" />
                  </button>
                </div>
                <p className="text-[0.9375rem] font-medium text-foreground">{app.name}</p>
                <p className="text-[0.8125rem] leading-[1.45] text-ink-3">{app.blurb}</p>
              </div>
            );
          })}
        </div>
      )}

      {note && <p className="text-[0.6875rem] leading-[1.55] text-ink-3">{note}</p>}
    </div>
  );
}

/**
 * The list as this app can honestly fill it: the repo it ships, the host it is
 * served from, and whatever `/api/health` reported.
 */
export function useConnectors({
  mode,
  model,
  storage,
  composio,
}: {
  mode: "demo" | "live" | null;
  model: string | null;
  storage: string | null;
  /** Composio Connect, as the server reported it: a key is configured, and
   *  at which host. Null until asked. Configured is the setting, not a live
   *  answer — `/api/health?check=composio` runs the actual MCP handshake. */
  composio?: { configured: boolean; host: string } | null;
}): Connector[] {
  // Read after mount, so the server's HTML and the client's first render agree.
  const [host, setHost] = useState<string | null>(null);
  useEffect(() => setHost(window.location.hostname), []);

  const onVercel = Boolean(host && /(^|\.)vercel\.app$/.test(host));
  const localStore = !storage || storage === "local";

  return [
    {
      id: "github",
      label: "GitHub",
      role: "source",
      detail: "Load-Bearing.",
      on: true,
    },
    {
      id: "vercel",
      label: "Vercel",
      role: "hosting",
      detail: onVercel ? "vercel.app" : (host ?? "—"),
      on: onVercel,
    },
    {
      id: "gemini",
      label: model ? titleCase(model) : "Model",
      role: "model",
      detail: mode === "live" ? "live" : mode === "demo" ? "no key" : "not checked",
      on: mode === "live",
      mark: markForProvider(model),
    },
    // Composio Connect: one MCP endpoint (connect.composio.dev/mcp) in front
    // of the connected apps. Lit only when the deployment holds a consumer
    // key — the row never claims Composio answered, because nothing here
    // asked it. Simple Icons has no Composio drawing, so the plug stands in
    // rather than an invented mark.
    {
      id: "composio",
      label: "Composio",
      role: "apps · MCP",
      detail: !composio ? "not checked" : composio.configured ? composio.host : "no key",
      on: Boolean(composio?.configured),
      mark: "generic",
    },
    // Lit for either real state: this device's browser storage is always in
    // use, and "supabase" is reported only after the server reached the
    // database. Grey only when /api/health has not answered yet.
    {
      id: "supabase",
      label: !storage ? "Storage" : localStore ? "Browser storage" : titleCase(storage),
      role: "storage",
      detail: !storage ? "not checked" : localStore ? "this device" : "connected",
      on: Boolean(storage),
      mark: markForProvider(storage),
    },
  ];
}

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
