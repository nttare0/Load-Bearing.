"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  TriangleAlert,
} from "lucide-react";
import { ConnectorList, useConnectors } from "@/components/Connectors";
import { DeleteButton } from "@/components/rare/delete-button";
import { Button } from "@/components/ui/button";
import { eraseLocal, formatBytes, localUsage } from "@/lib/erase";
import { EFFORTS, THINKING, type Effort } from "@/lib/effort";
import {
  BYOK_STORAGE,
  EMPTY_SETTINGS,
  checkKey,
  credentialNote,
  maskKey,
  type LlmSettings,
  type ProviderId,
} from "@/lib/byok";

/**
 * Settings, as a page.
 *
 * The page answers one question first: what is this app using right now? That
 * is the status row at the top, four facts with no controls. Below it, four
 * sections, each a real heading, in the order a person is likely to need them:
 * the model key, how hard it thinks, which connectors are live, and deleting
 * local data.
 *
 * Every control says what it does in a sentence beside it. Buttons are a verb
 * and an object. Errors name the field they are about. Nothing here depends on
 * a tooltip.
 */

type TestResult = { ok: boolean; line: string; detail?: string };

/** The touch height the page uses on phones; from `--to-touch` in globals.css. */
const TOUCH = "min-h-[var(--to-touch)] sm:min-h-0";

export function SettingsPage({
  settings,
  onChange,
  mode,
  model,
  storage,
  thinking,
  onThinking,
  onErased,
}: {
  settings: LlmSettings;
  onChange: (settings: LlmSettings) => void;
  mode: "demo" | "live" | null;
  model: string | null;
  storage: string | null;
  thinking: Effort;
  onThinking: (effort: Effort) => void;
  /** Called after everything local is gone, so the workspace can reset. */
  onErased: () => void;
}) {
  const [draft, setDraft] = useState(settings);
  const [reveal, setReveal] = useState(false);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [saved, setSaved] = useState(false);
  /**
   * What deleting would remove, counted before it is offered.
   *
   * Read in an effect rather than during render: this is a client component but
   * it still renders on the server first, where `localStorage` does not exist.
   */
  const [usage, setUsage] = useState<{ keys: number; bytes: number } | null>(null);
  const [erased, setErased] = useState<number | null>(null);
  useEffect(() => setUsage(localUsage()), []);

  const checked = checkKey(draft);
  const dirty =
    draft.key !== settings.key ||
    draft.provider !== settings.provider ||
    draft.remember !== settings.remember;

  const connectors = useConnectors({ mode, model, storage });

  const save = () => {
    onChange({ ...draft, key: draft.key.trim() });
    setSaved(true);
    setResult(null);
    window.setTimeout(() => setSaved(false), 1600);
  };

  const clear = () => {
    setDraft({ ...EMPTY_SETTINGS });
    onChange({ ...EMPTY_SETTINGS });
    setResult(null);
    setReveal(false);
  };

  const test = async () => {
    if (!checked.ok) {
      setResult({ ok: false, line: checked.reason });
      return;
    }
    setTesting(true);
    setResult(null);
    try {
      const response = await fetch("/api/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-llm-provider": checked.provider,
          "x-llm-key": checked.credential.key,
        },
        body: JSON.stringify({}),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        model?: string;
        ms?: number;
        reason?: string;
        note?: string | null;
      };
      if (data.ok) {
        setResult({
          ok: true,
          line: `The key works${data.model ? ` — ${data.model} answered` : ""}${
            data.ms ? ` in ${(data.ms / 1000).toFixed(1)}s` : ""
          }.`,
          detail: data.note ?? undefined,
        });
      } else {
        setResult({
          ok: false,
          line: data.reason ?? "That key did not work.",
          detail: data.note ?? undefined,
        });
      }
    } catch {
      setResult({ ok: false, line: "The check could not be sent. Try again." });
    } finally {
      setTesting(false);
    }
  };

  const usingOwnKey = Boolean(settings.key.trim());
  // A key that is present but shaped wrong is the one state the page must not
  // bury: it means requests are silently running on the deployment's key.
  const keyBroken = Boolean(draft.key.trim()) && !checked.ok;

  return (
    <div className="mx-auto flex w-full max-w-[40rem] flex-col gap-[1.75rem] px-[1rem] pb-[3rem] pt-[1rem] sm:px-[1.5rem] sm:pt-[1.5rem]">
      <Link
        href="/"
        className="flex w-fit items-center gap-[0.25rem] text-[0.8125rem] text-ink-2 hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-3.5" />
        Back to the workspace
      </Link>

      <header className="flex flex-col gap-[0.25rem]">
        <h1 className="lb-serif text-[1.75rem] leading-[1.15] text-foreground">Settings</h1>
        <p className="text-[0.875rem] leading-[1.6] text-ink-2">
          What this app is using right now, and what you can change about it.
        </p>
      </header>

      {/* ---- in use now: four facts, no controls ----------------------------- */}
      <section aria-label="In use now">
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--to-radius)] border border-[var(--to-border)] bg-[var(--to-border)] sm:grid-cols-4">
          <Fact label="Model" value={model ? prettyModel(model) : "None"} />
          <Fact
            label="Key"
            value={usingOwnKey ? maskKey(settings.key) : mode === "live" ? "This deployment's" : "None"}
            mono={usingOwnKey}
          />
          <Fact label="Thinking" value={THINKING[thinking].label} />
          <Fact label="Stored in" value={storage === "supabase" ? "The cloud" : "This browser"} />
        </dl>
      </section>

      {/* ---- model ---------------------------------------------------------- */}
      <Section
        id="settings-model"
        title="Your model"
        aside={usingOwnKey ? "Using your key" : "Using the deployment's key"}
        description="This deployment runs on a free key, which covers about four plans a day. Paste your own key and every report runs on it instead, so the deployment's quota is no longer yours to spend."
      >
        <div className="flex flex-col gap-[0.375rem]">
          <label htmlFor="api-key" className="text-[0.8125rem] font-medium text-foreground">
            API key
          </label>
          <div
            className={`flex items-center gap-[0.25rem] rounded-[var(--to-radius-sm)] border bg-[var(--to-bg)] pl-[0.625rem] pr-[0.25rem] transition-colors focus-within:border-[var(--to-border-strong)] ${
              keyBroken ? "border-[var(--to-danger)]" : "border-[var(--to-border)]"
            } ${TOUCH}`}
          >
            <input
              id="api-key"
              aria-invalid={keyBroken || undefined}
              aria-describedby={keyBroken ? "api-key-error" : "api-key-hint"}
              type={reveal ? "text" : "password"}
              value={draft.key}
              onChange={(event) => {
                setDraft((d) => ({ ...d, key: event.target.value }));
                setResult(null);
              }}
              placeholder="sk-ant-… or AIza…"
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              className="min-w-0 flex-1 bg-transparent py-[0.375rem] font-mono text-[0.875rem] text-foreground outline-none placeholder:text-ink-3"
            />
            <button
              type="button"
              onClick={() => setReveal((v) => !v)}
              aria-label={reveal ? "Hide the key" : "Show the key"}
              aria-pressed={reveal}
              className="flex size-9 shrink-0 items-center justify-center rounded-[var(--to-radius-sm)] text-ink-2 hover:bg-[var(--to-surface-2)] hover:text-foreground sm:size-7"
            >
              {reveal ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
            </button>
          </div>

          {keyBroken ? (
            <p
              id="api-key-error"
              role="alert"
              className="flex items-start gap-[0.375rem] text-[0.8125rem] leading-[1.5] text-[var(--to-danger)]"
            >
              <TriangleAlert aria-hidden className="mt-[0.125rem] size-3.5 shrink-0" />
              {checked.ok ? null : checked.reason}
            </p>
          ) : draft.key.trim() && checked.ok ? (
            <p className="flex items-center gap-[0.375rem] text-[0.8125rem] text-ink-2">
              <Check aria-hidden className="size-3.5 shrink-0 text-[var(--to-success)]" />
              Looks like a {checked.provider === "gemini" ? "Google AI Studio" : "Anthropic"} key.
            </p>
          ) : (
            <p id="api-key-hint" className="text-[0.8125rem] leading-[1.5] text-ink-2">
              Stored only if you turn on “Remember on this device” below.
            </p>
          )}
        </div>

        {/* Provider: inferred from the key, but overridable, because inference can be wrong. */}
        <div className="flex flex-col gap-[0.375rem]">
          <span id="provider-label" className="text-[0.8125rem] font-medium text-foreground">
            Provider
          </span>
          <div
            role="radiogroup"
            aria-labelledby="provider-label"
            className="inline-flex w-fit gap-[0.25rem] rounded-[var(--to-radius-sm)] border border-[var(--to-border)] p-[0.1875rem]"
          >
            {(["auto", "anthropic", "gemini"] as const).map((choice) => {
              const active = draft.provider === choice;
              return (
                <button
                  key={choice}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setDraft((d) => ({ ...d, provider: choice as ProviderId | "auto" }));
                    setResult(null);
                  }}
                  className={`flex items-center justify-center rounded-[calc(var(--to-radius-sm)-0.125rem)] px-[0.75rem] text-[0.8125rem] transition-colors ${TOUCH} sm:py-[0.25rem] ${
                    active
                      ? "bg-[var(--to-surface-2)] text-foreground"
                      : "text-ink-2 hover:text-foreground"
                  }`}
                >
                  {choice === "auto" ? "Detect from key" : choice === "anthropic" ? "Anthropic" : "Gemini"}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-start gap-[0.5rem] text-[0.8125rem] leading-[1.55] text-ink-2">
          <input
            type="checkbox"
            checked={draft.remember}
            onChange={(event) => setDraft((d) => ({ ...d, remember: event.target.checked }))}
            className="mt-[0.1875rem] size-4 shrink-0 accent-[var(--to-accent)]"
          />
          <span>
            Remember on this device. When off, the key lives only in this tab, and closing the tab
            forgets it.
          </span>
        </label>

        {/* Result of a real call, readable at a glance. */}
        {result && (
          <p
            role="status"
            className={`flex items-start gap-[0.5rem] rounded-[var(--to-radius-sm)] border px-[0.75rem] py-[0.5rem] text-[0.8125rem] leading-[1.5] ${
              result.ok
                ? "border-[var(--to-border)] text-ink-2"
                : "border-[var(--to-danger)] text-[var(--to-danger)]"
            }`}
          >
            {result.ok ? (
              <Check aria-hidden className="mt-[0.125rem] size-3.5 shrink-0 text-[var(--to-success)]" />
            ) : (
              <TriangleAlert aria-hidden className="mt-[0.125rem] size-3.5 shrink-0" />
            )}
            <span>
              {result.line}
              {result.detail && <span className="mt-[0.125rem] block text-[0.75rem] text-ink-2">{result.detail}</span>}
            </span>
          </p>
        )}

        {/* Actions, in the order they are reached for. */}
        <div className="flex flex-wrap items-center gap-[0.5rem]">
          <Button
            type="button"
            variant="outline"
            onClick={test}
            disabled={testing || !checked.ok}
            className={`${TOUCH} sm:h-9`}
          >
            {testing ? <Loader2 aria-hidden className="animate-spin" /> : <Check aria-hidden />}
            {testing ? "Testing…" : "Test this key"}
          </Button>

          <Button
            type="button"
            onClick={save}
            disabled={!dirty || (Boolean(draft.key.trim()) && !checked.ok)}
            className={`${TOUCH} sm:h-9`}
          >
            {saved && <Check aria-hidden />}
            {saved ? "Saved" : "Use this key"}
          </Button>

          {(settings.key || draft.key) && (
            <Button
              type="button"
              variant="ghost"
              onClick={clear}
              className={`ml-auto text-ink-2 hover:text-[var(--to-danger)] ${TOUCH} sm:h-9`}
            >
              Forget this key
            </Button>
          )}
        </div>

        <p className="text-[0.75rem] leading-[1.55] text-ink-2">
          {settings.key
            ? credentialNote(
                (settings.provider === "anthropic" || settings.provider === "gemini"
                  ? settings.provider
                  : null) ?? "gemini",
              )
            : `Saved keys live in this browser's storage under "${BYOK_STORAGE}". Nothing about a key is written into a report, a share link, or the server.`}
        </p>

        <KeyLinks />
      </Section>

      {/* ---- thinking ------------------------------------------------------- */}
      <Section
        id="settings-thinking"
        title="Thinking"
        aside={THINKING[thinking].label}
        description="How hard the model works before it answers. It reaches the model as a thinking budget, so this is a real cost, not a preference."
      >
        <div role="radiogroup" aria-label="How hard the model thinks" className="flex flex-col gap-[0.375rem]">
          {EFFORTS.map((effort) => {
            const spec = THINKING[effort];
            const active = effort === thinking;
            return (
              <button
                key={effort}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onThinking(effort)}
                className={`flex items-start gap-[0.625rem] rounded-[var(--to-radius-sm)] border px-[0.75rem] py-[0.5rem] text-left transition-colors ${TOUCH} ${
                  active
                    ? "border-[var(--to-border-strong)] bg-[var(--to-surface-2)]"
                    : "border-[var(--to-border)] hover:bg-[var(--to-surface-2)]"
                }`}
              >
                {/* A radio, drawn: filled and ringed when chosen. */}
                <span
                  aria-hidden
                  className={`mt-[0.1875rem] flex size-4 shrink-0 items-center justify-center rounded-full border ${
                    active ? "border-[var(--to-accent)]" : "border-[var(--to-border-strong)]"
                  }`}
                >
                  {active && <span className="size-2 rounded-full bg-[var(--to-accent)]" />}
                </span>

                <span className="flex min-w-0 flex-1 flex-col gap-[0.125rem]">
                  <span className="flex flex-wrap items-baseline gap-x-[0.5rem]">
                    <span className="text-[0.875rem] text-foreground">{spec.label}</span>
                    <span className="lb-mono text-[0.6875rem] uppercase tracking-[0.04em] text-ink-2">
                      {spec.hint} · {spec.cost}
                    </span>
                  </span>
                  <span className="text-[0.8125rem] leading-[1.5] text-ink-2">{spec.detail}</span>
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-[0.75rem] leading-[1.55] text-ink-2">
          {mode === "live" && model && !/gemini/i.test(model)
            ? "Claude does not expose a thinking level here, so this changes how the report is read, not how hard the model reasons."
            : "Holding the send button climbs from here for a single run; letting go sends at that level."}
        </p>
      </Section>

      {/* ---- connectors ----------------------------------------------------- */}
      <Section
        id="settings-connectors"
        title="Connectors"
        aside={`${connectors.filter((c) => c.on).length} of ${connectors.length} on`}
        description="Only services this app can confirm are shown as connected."
      >
        <ConnectorList connectors={connectors} />

        {/* About the reports, not the connections, so no connector row can say it. */}
        <p className="text-[0.75rem] leading-[1.55] text-ink-2">
          {storage === "supabase"
            ? "Supabase is on, so a report you choose to keep is stored on the server and reachable from another device."
            : "Supabase is off in this deployment, so nothing you paste leaves this browser. Reports live here until you clear them."}
        </p>
      </Section>

      {/* ---- delete everything ---------------------------------------------- */}
      <Section
        id="settings-data"
        title="Delete your data"
        aside={usage ? `${usage.keys} keys · ${formatBytes(usage.bytes)}` : "…"}
        description="Every chat, plan, report and pasted key, removed from this browser in one go. Chats can also be deleted one at a time from the list."
      >
        <p className="text-[0.75rem] leading-[1.55] text-ink-2">
          {storage === "supabase"
            ? "Reports you chose to keep are also on the server. This clears this browser; ask the operator to remove the stored copies."
            : "Nothing is stored on the server, so this is everything."}
        </p>

        <div className="flex flex-wrap items-center gap-[0.75rem]">
          <DeleteButton
            tile={44}
            className="rounded-[var(--to-radius-sm)]"
            onConfirm={() => {
              const removed = eraseLocal();
              setErased(removed);
              setUsage({ keys: 0, bytes: 0 });
              setDraft((d) => ({ ...d, key: "" }));
              onErased();
            }}
            onCancel={() => undefined}
          />
          <span className="text-[0.8125rem] text-ink-2" aria-live="polite">
            {erased === null
              ? "Hold to delete everything"
              : erased === 0
                ? "There was nothing stored."
                : `Deleted ${erased} ${erased === 1 ? "key" : "keys"}. Reloading…`}
          </span>
        </div>
      </Section>

      <p className="px-[0.25rem] text-[0.75rem] leading-[1.5] text-ink-2">
        Hold-to-delete control from{" "}
        <a
          href="https://www.rareui.com"
          target="_blank"
          rel="noreferrer noopener"
          className="underline underline-offset-2 hover:text-foreground"
        >
          Rare UI
        </a>
      </p>
    </div>
  );
}

/** A titled section: heading, what it controls, then its controls. */
function Section({
  id,
  title,
  aside,
  description,
  children,
}: {
  id: string;
  title: string;
  aside?: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-[1rem] border-t border-[var(--to-border)] pt-[1.5rem]"
    >
      <div className="flex flex-col gap-[0.25rem]">
        <div className="flex flex-wrap items-baseline justify-between gap-x-[0.75rem] gap-y-[0.125rem]">
          <h2 id={id} className="text-[1rem] font-medium text-foreground">
            {title}
          </h2>
          {aside && <span className="text-[0.8125rem] text-ink-2">{aside}</span>}
        </div>
        <p className="text-[0.875rem] leading-[1.6] text-ink-2">{description}</p>
      </div>
      {children}
    </section>
  );
}

/** One fact about the current state, with no control on it. */
function Fact({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-[0.125rem] bg-[var(--to-surface)] px-[0.75rem] py-[0.5rem]">
      <dt className="text-[0.75rem] text-ink-2">{label}</dt>
      <dd
        className={`truncate text-[0.875rem] text-foreground ${mono ? "font-mono" : ""}`}
        title={value}
      >
        {value}
      </dd>
    </div>
  );
}

/** `gemini-3.8-flash` reads better as `Gemini 3.8 Flash`. */
function prettyModel(model: string): string {
  return model
    .split("-")
    .map((part) => (/^\d/.test(part) ? part : part.charAt(0).toUpperCase() + part.slice(1)))
    .join(" ");
}

/** Where a key comes from, one click each. */
function KeyLinks() {
  const links = [
    { label: "Get a free Gemini key", href: "https://aistudio.google.com/apikey" },
    { label: "Anthropic API keys", href: "https://console.anthropic.com/settings/keys" },
  ];
  return (
    <ul className="flex flex-wrap gap-x-[1rem] gap-y-[0.25rem]">
      {links.map((link) => (
        <li key={link.href}>
          <a
            href={link.href}
            target="_blank"
            rel="noreferrer noopener"
            className={`flex items-center gap-[0.25rem] text-[0.8125rem] text-ink-2 underline-offset-2 hover:text-foreground hover:underline ${TOUCH} sm:min-h-0`}
          >
            <ChevronRight aria-hidden className="size-3.5 shrink-0" />
            {link.label}
            <ExternalLink aria-hidden className="size-3 shrink-0 opacity-70" />
          </a>
        </li>
      ))}
    </ul>
  );
}
