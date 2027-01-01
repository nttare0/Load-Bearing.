"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { ThemeSelector } from "@/components/ui/theme-selector";
import {
  ArrowLeft,
  Brain,
  Check,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  LayoutGrid,
  Loader2,
  Sun,
  Trash2,
  TriangleAlert,
  X,
  type LucideIcon,
} from "lucide-react";
import { ConnectorCards, useConnectors } from "@/components/Connectors";
import { DeleteButton } from "@/components/rare/delete-button";
import { eraseLocal, formatBytes, localUsage } from "@/lib/erase";
import { EFFORTS, THINKING, type Effort } from "@/lib/effort";
import {
  BYOK_STORAGE,
  COMPATIBLE_PRESETS,
  EMPTY_SETTINGS,
  OPENAI_BASE_URL,
  MODEL_CHOICES,
  OPENAI_DEFAULT_MODEL,
  llmHeaders,
  checkKey,
  compatiblePresetForKey,
  credentialNote,
  inferProvider,
  maskKey,
  providerLabel,
  type LlmSettings,
  type ProviderId,
} from "@/lib/byok";

/**
 * Settings, as a page.
 *
 * A two-pane window, in the shape settings screens usually take: a slim rail
 * on the left naming each section, one panel on the right showing it. The
 * rail holds only sections that exist - General (what is in use), Your model
 * (the key), Thinking (the effort), Connectors, and Your data (deletion) -
 * with the way back to the workspace at its foot, where a sign-out would sit
 * in an app that had accounts. This one has none, so there is no sign-out to
 * draw.
 *
 * The page's job is unchanged: answer **"what is this app using right now?"**
 * before offering anything to change. That answer is the General panel - four
 * facts, no controls. Every control states its consequence in a sentence
 * underneath rather than relying on a tooltip, and a key that is present but
 * shaped wrong puts a dot on its rail entry so the state is visible from any
 * panel.
 *
 * All five panels stay mounted and are shown one at a time, so switching
 * sections never loses a half-typed key or a connectors search.
 */

type TestResult = { ok: boolean; line: string; detail?: string };

type SectionId = "general" | "model" | "thinking" | "connectors" | "data" | "about";

/** The rail, in the order a person reaches for them. */
const SECTIONS: { id: SectionId; label: string; icon: LucideIcon }[] = [
  { id: "general", label: "General", icon: Sun },
  { id: "model", label: "Your model", icon: KeyRound },
  { id: "thinking", label: "Thinking", icon: Brain },
  { id: "connectors", label: "Connectors", icon: LayoutGrid },
  { id: "data", label: "Your data", icon: Trash2 },
  { id: "about", label: "About", icon: Info },
];

export function SettingsPage({
  settings,
  onChange,
  mode,
  model,
  storage,
  thinking,
  onThinking,
  onErased,
  deployments = [],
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
  /** The deployment's own providers a visitor can run on without a key. */
  deployments?: { provider: ProviderId; label: string; model: string; models: string[] }[];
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
  /** Which rail entry is showing. Panels stay mounted (see the return). */
  const [section, setSection] = useState<SectionId>("general");
  useEffect(() => setUsage(localUsage()), []);

  const checked = checkKey(draft);
  const dirty =
    draft.key !== settings.key ||
    draft.provider !== settings.provider ||
    draft.baseUrl !== settings.baseUrl ||
    draft.model !== settings.model ||
    draft.remember !== settings.remember;

  // What the saved key turns out to be, for the note under the actions. The
  // draft's own check is about half-typed pastes; the saved one is the fact.
  const savedCheck = checkKey(settings);
  const savedProvider: ProviderId = savedCheck.ok ? savedCheck.provider : (inferProvider(settings.key) ?? "openai");

  // The OpenAI-family fields show when the choice or the key shape says so:
  // an explicit pick, or whatever detection made of the paste so far.
  const familyChoice: ProviderId | "auto" | null = checked.ok
    ? checked.provider
    : draft.provider !== "auto"
      ? draft.provider
      : inferProvider(draft.key);
  const showFamilyFields = familyChoice === "openai" || familyChoice === "openai-compatible";
  // Anthropic and Gemini offer a fixed list of models, so they get chips; the
  // OpenAI family takes a free-text model id instead.
  // A compatible service's choices come from its preset, matched by the base
  // URL in the form or by the key's shape. Other families use MODEL_CHOICES.
  const presetForForm =
    COMPATIBLE_PRESETS.find((preset) => preset.baseUrl === draft.baseUrl) ?? compatiblePresetForKey(draft.key);
  const modelChoices =
    familyChoice === "openai-compatible"
      ? presetForForm?.models
      : familyChoice
        ? MODEL_CHOICES[familyChoice]
        : undefined;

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
          // Same headers as every other call: an OpenAI-compatible key needs
          // its base URL and model here too, or the server refuses it.
          ...llmHeaders(draft),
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
      setResult({ ok: false, line: "The check itself failed to send. Try again." });
    } finally {
      setTesting(false);
    }
  };

  const { theme, setTheme } = useTheme();
  const usingOwnKey = Boolean(settings.key.trim());
  const chosenDeployment = settings.deploymentProvider
    ? deployments.find((option) => option.provider === settings.deploymentProvider)
    : undefined;
  // A key that is present but shaped wrong is the one state the page must not
  // bury: it means requests are silently running on the deployment's key.
  const keyBroken = Boolean(draft.key.trim()) && !checked.ok;

  return (
    <div className="mx-auto w-full max-w-[56rem] px-[1rem] pb-[3rem] pt-[2rem]">
      <div className="overflow-hidden rounded-[1.25rem] border border-[color-mix(in_srgb,var(--foreground)_8%,transparent)] bg-[var(--to-surface)] shadow-[0_24px_64px_rgba(0,0,0,0.12)]">
        {/* ---- chrome: the name of the window, and the way out ------------- */}
        <div className="flex items-center justify-between border-b border-[var(--to-border)] px-[1.5rem] py-[1rem]">
          <h1 className="text-[1rem] font-medium leading-[1.25] text-foreground">Settings</h1>
          <Link
            href="/"
            aria-label="Back to the workspace"
            title="Back to the workspace"
            className="-mr-[0.25rem] rounded-full p-[0.25rem] text-ink-3 transition-colors hover:bg-[var(--to-surface-2)] hover:text-foreground"
          >
            <X aria-hidden className="size-[1.125rem]" />
          </Link>
        </div>

        <div className="flex flex-col sm:flex-row">
          {/* ---- the rail: one entry per real section ---------------------- */}
          <aside className="shrink-0 border-b border-[var(--to-border)] sm:flex sm:w-[15rem] sm:flex-col sm:border-b-0 sm:border-r sm:bg-[color-mix(in_srgb,var(--foreground)_1.5%,transparent)]">
            <nav
              aria-label="Settings sections"
              className="flex gap-[0.25rem] overflow-x-auto p-[0.75rem] sm:flex-col sm:overflow-visible"
            >
              {SECTIONS.map((item) => {
                const Icon = item.icon;
                const active = item.id === section;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={`flex shrink-0 items-center gap-[0.625rem] rounded-[0.5rem] px-[0.75rem] py-[0.5rem] text-left text-[0.875rem] transition-colors ${
                      active
                        ? "bg-[var(--to-surface-2)] font-medium text-foreground"
                        : "text-ink-2 hover:bg-[var(--to-surface-2)] hover:text-foreground"
                    }`}
                  >
                    <Icon aria-hidden className="size-4 shrink-0" />
                    <span className="whitespace-nowrap">{item.label}</span>
                    {item.id === "model" && keyBroken && (
                      <>
                        <span
                          aria-hidden
                          className="ml-auto size-[0.4375rem] shrink-0 rounded-full bg-[var(--to-danger)]"
                        />
                        <span className="sr-only">that key needs attention</span>
                      </>
                    )}
                    {item.id === "connectors" && (
                      <span className="ml-auto shrink-0 text-[0.6875rem] text-ink-3">
                        {connectors.filter((c) => c.on).length}/{connectors.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <Link
              href="/"
              className="mt-auto hidden items-center gap-[0.625rem] border-t border-[var(--to-border)] px-[1.5rem] py-[0.875rem] text-[0.875rem] text-ink-2 transition-colors hover:text-foreground sm:flex"
            >
              <ArrowLeft aria-hidden className="size-4 shrink-0" />
              Back to workspace
            </Link>
          </aside>

          {/* ---- panels: all mounted, one shown ---------------------------- */}
          <div className="min-w-0 flex-1 px-[1.5rem] py-[1.5rem] sm:px-[2.25rem] sm:py-[1.75rem]">
            <section hidden={section !== "general"} aria-label="General">
              <PanelHeading
                title="General"
                sub="What this app is using right now."
              />
              <div className="mb-[1.25rem] border-b border-[var(--to-border)] pb-[1.25rem]">
                <div className="text-[0.875rem] text-foreground">Appearance</div>
                <p className="mt-[0.125rem] text-[0.75rem] leading-[1.5] text-ink-3">Light or dark. Stored in this browser.</p>
                <div className="mt-[1rem]">
                  <ThemeSelector value={theme ?? null} onChange={(next) => setTheme(next)} />
                </div>
              </div>
              <div className="mb-[0.5rem] text-[0.75rem] text-ink-3">4 of 4 set</div>
              <div className="flex flex-col">
                <FactRow label="Model" value={model ? prettyModel(model) : "none"} tone={mode === "live" ? "ok" : "off"} />
                <FactRow
                  label="Key"
                  value={usingOwnKey ? maskKey(settings.key) : mode === "live" ? "this deployment's" : "none"}
                  tone={usingOwnKey || mode === "live" ? "ok" : "off"}
                  mono={usingOwnKey}
                />
                <FactRow label="Thinking" value={THINKING[thinking].label} tone="ok" />
                <FactRow label="Work is kept" value={storage === "supabase" ? "in the cloud" : "in this browser"} tone="ok" />
              </div>
            </section>

            <section hidden={section !== "model"} aria-label="Your model">
              <PanelHeading
                title="Your model"
                sub={
                  usingOwnKey
                    ? "Every report runs on the key you pasted here."
                    : chosenDeployment
                      ? `Running on this deployment's ${chosenDeployment.label} key.`
                      : "Running on this deployment's free key, which buys about four plans a day."
                }
                aside={
                  <span
                    className={`shrink-0 rounded-[var(--to-radius-pill)] px-[0.5rem] py-[0.125rem] text-[0.6875rem] ${
                      usingOwnKey ? "bg-[var(--to-surface-2)] text-ink-2" : "text-ink-3"
                    }`}
                  >
                    {usingOwnKey ? "yours" : "the deployment's"}
                  </span>
                }
              />
              {!usingOwnKey && deployments.length > 0 && (
                <div className="mb-[0.75rem] flex flex-col gap-[0.375rem]">
                  <span className="text-[0.6875rem] text-ink-3">
                    Or run on a key this deployment already has, with no key of your own
                  </span>
                  <div role="radiogroup" aria-label="Run on this deployment" className="flex flex-wrap gap-[0.25rem]">
                    {deployments.map((option) => {
                      const selected = settings.deploymentProvider === option.provider;
                      return (
                        <button
                          key={option.provider}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => onChange({ ...settings, deploymentProvider: option.provider, deploymentModel: "" })}
                          className={`rounded-[var(--to-radius-pill)] border px-[0.5rem] py-[0.0625rem] text-[0.6875rem] transition-colors ${
                            selected
                              ? "border-[var(--to-border-strong)] bg-[var(--to-surface-2)] text-foreground"
                              : "border-[var(--to-border)] text-ink-3 hover:text-foreground"
                          }`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      role="radio"
                      aria-checked={!settings.deploymentProvider}
                      onClick={() => onChange({ ...settings, deploymentProvider: null, deploymentModel: "" })}
                      className={`rounded-[var(--to-radius-pill)] border px-[0.5rem] py-[0.0625rem] text-[0.6875rem] transition-colors ${
                        !settings.deploymentProvider
                          ? "border-[var(--to-border-strong)] bg-[var(--to-surface-2)] text-foreground"
                          : "border-[var(--to-border)] text-ink-3 hover:text-foreground"
                      }`}
                    >
                      Default
                    </button>
                  </div>
                  {chosenDeployment && chosenDeployment.models.length > 0 && (
                    <div role="radiogroup" aria-label="Model on this deployment" className="flex flex-wrap gap-[0.25rem]">
                      {chosenDeployment.models.map((m, index) => {
                        const selected = settings.deploymentModel ? settings.deploymentModel === m : index === 0;
                        return (
                          <button
                            key={m}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => onChange({ ...settings, deploymentModel: index === 0 ? "" : m })}
                            className={`rounded-[var(--to-radius-pill)] border px-[0.5rem] py-[0.0625rem] font-mono text-[0.6875rem] transition-colors ${
                              selected
                                ? "border-[var(--to-border-strong)] bg-[var(--to-surface-2)] text-foreground"
                                : "border-[var(--to-border)] text-ink-3 hover:text-foreground"
                            }`}
                          >
                            {m}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-[0.625rem]">
                <p className="text-[0.8125rem] leading-[1.55] text-ink-2">
                              This deployment runs on a free key, which buys about four plans a day. Paste your
                              own and every report runs on it instead — the deployment&apos;s quota stops being
                              yours to spend. Anthropic, Google Gemini, OpenAI, or any OpenAI-compatible service
                              (OpenRouter, DeepSeek, Groq, xAI, Mistral…): the kind is detected from the key itself,
                              so there is nothing to configure first.
                            </p>

                            {/* The field, at input size, with its actions beside it. */}
                            <div className="flex flex-col gap-[0.375rem]">
                              <label htmlFor="api-key" className="text-[0.6875rem] font-medium text-ink-2">
                                API key
                              </label>
                              <div
                                className={`flex items-center gap-[0.25rem] rounded-[0.375rem] border bg-[var(--to-bg)] px-[0.375rem] py-[0.25rem] transition-colors focus-within:border-[var(--to-border-strong)] ${
                                  keyBroken ? "border-[var(--to-danger)]" : "border-[var(--to-border)]"
                                }`}
                              >
                                <input
                                  id="api-key"
                                  aria-invalid={keyBroken || undefined}
                                  aria-describedby={keyBroken ? "api-key-error" : undefined}
                                  type={reveal ? "text" : "password"}
                                  value={draft.key}
                                  onChange={(event) => {
                                    setDraft((d) => ({ ...d, key: event.target.value }));
                                    setResult(null);
                                  }}
                                  placeholder="sk-ant-…, AIza…, or sk-…"
                                  spellCheck={false}
                                  autoComplete="off"
                                  autoCapitalize="off"
                                  className="min-w-0 flex-1 bg-transparent px-[0.125rem] py-[0.125rem] font-mono text-[0.8125rem] text-foreground outline-none placeholder:text-ink-3"
                                />
                                <button
                                  type="button"
                                  onClick={() => setReveal((v) => !v)}
                                  aria-label={reveal ? "Hide the key" : "Show the key"}
                                  aria-pressed={reveal}
                                  className="shrink-0 rounded-[0.25rem] p-[0.25rem] text-ink-3 hover:bg-[var(--to-surface-2)] hover:text-foreground"
                                >
                                  {reveal ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
                                </button>
                              </div>

                              {/* A wrong key is a warning, not a red field border alone. */}
                              {keyBroken && (
                                <p
                                  id="api-key-error"
                                  role="alert"
                                  className="flex items-start gap-[0.3125rem] text-[0.75rem] leading-[1.5] text-[var(--to-danger)]"
                                >
                                  <TriangleAlert aria-hidden className="mt-[0.125rem] size-3.5 shrink-0" />
                                  {checked.ok ? null : checked.reason}
                                </p>
                              )}

                              {draft.key.trim() && checked.ok && (
                                <p className="flex items-center gap-[0.3125rem] text-[0.75rem] text-ink-3">
                                  {(() => {
                                    const preset =
                                      checked.provider === "openai-compatible"
                                        ? compatiblePresetForKey(draft.key)
                                        : null;
                                    const label = preset ? preset.label : providerLabel(checked.provider);
                                    const article = /^[aeiou]/i.test(label) ? "an" : "a";
                                    return (
                                      <>
                                        Looks like {article} {label} key.
                                      </>
                                    );
                                  })()}
                                </p>
                              )}
                            </div>

                            {/* Provider: inferred, but overridable, because inference can be wrong. */}
                            <div className="flex flex-wrap items-center gap-[0.375rem]">
                              <span className="text-[0.6875rem] text-ink-3">Provider</span>
                              <div role="radiogroup" aria-label="Provider" className="flex gap-[0.25rem]">
                                {["auto", "anthropic", "gemini", "openai", "openai-compatible"].map((choice) => (
                                  <button
                                    key={choice}
                                    type="button"
                                    role="radio"
                                    aria-checked={draft.provider === choice}
                                    onClick={() => {
                                      setDraft((d) => ({ ...d, provider: choice as ProviderId | "auto" }));
                                      setResult(null);
                                    }}
                                    className={`rounded-[var(--to-radius-pill)] border px-[0.5rem] py-[0.0625rem] text-[0.6875rem] transition-colors ${
                                      draft.provider === choice
                                        ? "border-[var(--to-border-strong)] bg-[var(--to-surface-2)] text-foreground"
                                        : "border-[var(--to-border)] text-ink-3 hover:text-foreground"
                                    }`}
                                  >
                                    {choice === "auto"
                                      ? "Detect"
                                      : choice === "anthropic"
                                        ? "Anthropic"
                                        : choice === "gemini"
                                          ? "Gemini"
                                          : choice === "openai"
                                            ? "OpenAI"
                                            : "Compatible"}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {modelChoices && (
                              <div className="flex flex-wrap items-center gap-[0.25rem]" role="radiogroup" aria-label="Model">
                                <span className="text-[0.6875rem] text-ink-3">Model</span>
                                {["", ...modelChoices].map((choice) => {
                                  const selected = draft.model === choice;
                                  return (
                                    <button
                                      key={choice || "default"}
                                      type="button"
                                      role="radio"
                                      aria-checked={selected}
                                      onClick={() => {
                                        setDraft((d) => ({ ...d, model: choice }));
                                        setResult(null);
                                      }}
                                      className={`rounded-[var(--to-radius-pill)] border px-[0.5rem] py-[0.0625rem] font-mono text-[0.6875rem] transition-colors ${
                                        selected
                                          ? "border-[var(--to-border-strong)] bg-[var(--to-surface-2)] text-foreground"
                                          : "border-[var(--to-border)] text-ink-3 hover:text-foreground"
                                      }`}
                                    >
                                      {choice || `${modelChoices[0]} (default)`}
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {showFamilyFields && (
                              <div className="flex flex-col gap-[0.375rem]">
                                {familyChoice === "openai-compatible" && (
                                  <div className="flex flex-wrap items-center gap-[0.25rem]">
                                    <span className="text-[0.6875rem] text-ink-3">Service</span>
                                    {COMPATIBLE_PRESETS.map((preset) => (
                                      <button
                                        key={preset.id}
                                        type="button"
                                        aria-pressed={draft.baseUrl === preset.baseUrl}
                                        onClick={() => {
                                          setDraft((d) => ({
                                            ...d,
                                            provider: "openai-compatible",
                                            baseUrl: preset.baseUrl,
                                            model: preset.model,
                                          }));
                                          setResult(null);
                                        }}
                                        className={`rounded-[var(--to-radius-pill)] border px-[0.5rem] py-[0.0625rem] text-[0.6875rem] transition-colors ${
                                          draft.baseUrl === preset.baseUrl
                                            ? "border-[var(--to-border-strong)] bg-[var(--to-surface-2)] text-foreground"
                                            : "border-[var(--to-border)] text-ink-3 hover:text-foreground"
                                        }`}
                                      >
                                        {preset.label}
                                      </button>
                                    ))}
                                  </div>
                                )}
                                <label htmlFor="llm-base-url" className="text-[0.6875rem] font-medium text-ink-2">
                                  Base URL{familyChoice === "openai" ? " (optional)" : ""}
                                </label>
                                <input
                                  id="llm-base-url"
                                  type="text"
                                  value={draft.baseUrl}
                                  onChange={(event) => {
                                    setDraft((d) => ({ ...d, baseUrl: event.target.value }));
                                    setResult(null);
                                  }}
                                  placeholder={familyChoice === "openai" ? OPENAI_BASE_URL : "https://…/v1"}
                                  spellCheck={false}
                                  autoComplete="off"
                                  autoCapitalize="off"
                                  className="rounded-[0.375rem] border border-[var(--to-border)] bg-[var(--to-bg)] px-[0.5rem] py-[0.25rem] font-mono text-[0.8125rem] text-foreground outline-none placeholder:text-ink-3 focus:border-[var(--to-border-strong)]"
                                />
                                <label htmlFor="llm-model" className="text-[0.6875rem] font-medium text-ink-2">
                                  Model{familyChoice === "openai" ? " (optional)" : ""}
                                </label>
                                <input
                                  id="llm-model"
                                  type="text"
                                  value={draft.model}
                                  onChange={(event) => {
                                    setDraft((d) => ({ ...d, model: event.target.value }));
                                    setResult(null);
                                  }}
                                  placeholder={
                                    familyChoice === "openai"
                                      ? OPENAI_DEFAULT_MODEL
                                      : (compatiblePresetForKey(draft.key)?.model ?? "the provider's model id")
                                  }
                                  spellCheck={false}
                                  autoComplete="off"
                                  autoCapitalize="off"
                                  className="rounded-[0.375rem] border border-[var(--to-border)] bg-[var(--to-bg)] px-[0.5rem] py-[0.25rem] font-mono text-[0.8125rem] text-foreground outline-none placeholder:text-ink-3 focus:border-[var(--to-border-strong)]"
                                />
                                <p className="text-[0.6875rem] leading-[1.5] text-ink-3">
                                  {familyChoice === "openai"
                                    ? "Defaults to OpenAI itself. Point this at a proxy or gateway only if you run one."
                                    : "Pick a service above, or paste its API root and a model id exactly as it lists them. The key is only ever sent to this address, over https."}
                                </p>
                              </div>
                            )}

                            <label className="flex items-start gap-[0.375rem] text-[0.75rem] leading-[1.5] text-ink-3">
                              <input
                                type="checkbox"
                                checked={draft.remember}
                                onChange={(event) => setDraft((d) => ({ ...d, remember: event.target.checked }))}
                                className="mt-[0.1875rem] size-3 shrink-0 accent-[var(--to-accent)]"
                              />
                              <span>
                                Remember on this device. Off, the key lives only in this tab — closing it forgets
                                the key, which is what a borrowed machine wants.
                              </span>
                            </label>

                            {/* Result of a real call, in a box that can be read at a glance. */}
                            {result && (
                              <p
                                role="status"
                                className={`flex items-start gap-[0.375rem] rounded-[0.375rem] border px-[0.5rem] py-[0.375rem] text-[0.75rem] leading-[1.5] ${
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
                                  {result.detail && (
                                    <span className="mt-[0.125rem] block text-[0.6875rem] text-ink-3">
                                      {result.detail}
                                    </span>
                                  )}
                                </span>
                              </p>
                            )}

                            {/* Actions, in the order they are reached for. */}
                            <div className="flex flex-wrap items-center gap-[0.375rem]">
                              <button
                                type="button"
                                onClick={test}
                                disabled={testing || !checked.ok}
                                className="flex items-center gap-[0.25rem] rounded-[0.375rem] border border-[var(--to-border)] px-[0.625rem] py-[0.25rem] text-[0.75rem] text-ink-2 hover:border-[var(--to-border-strong)] hover:text-foreground disabled:opacity-50"
                              >
                                {testing && <Loader2 aria-hidden className="size-3.5 animate-spin" />}
                                {testing ? "Testing…" : "Test this key"}
                              </button>

                              <button
                                type="button"
                                onClick={save}
                                disabled={!dirty || (Boolean(draft.key.trim()) && !checked.ok)}
                                className="flex items-center gap-[0.25rem] rounded-[0.375rem] border border-[var(--to-border-strong)] bg-[var(--to-surface-2)] px-[0.625rem] py-[0.25rem] text-[0.75rem] text-foreground hover:border-[var(--to-border-strong)] disabled:opacity-50"
                              >
                                {saved ? "Saved" : "Use this key"}
                              </button>

                              {(settings.key || draft.key) && (
                                <button
                                  type="button"
                                  onClick={clear}
                                  className="ml-auto flex items-center gap-[0.25rem] text-[0.6875rem] text-ink-3 hover:text-[var(--to-danger)]"
                                >
                                  <Trash2 aria-hidden className="size-3" />
                                  Forget it
                                </button>
                              )}
                            </div>

                            <p className="border-t border-[var(--to-border)] pt-[0.5rem] text-[0.6875rem] leading-[1.55] text-ink-3">
                              {settings.key
                                ? credentialNote(savedProvider)
                                : `Saved keys live in this browser's storage under "${BYOK_STORAGE}". Nothing about a key is written into a report, a share link, or the server.`}
                            </p>

                            <KeyLinks />
              </div>
            </section>

            <section hidden={section !== "thinking"} aria-label="Thinking">
              <PanelHeading
                title="Thinking"
                sub="How hard the model works before it answers. It reaches the model as a thinking budget, so this is a real cost, not a preference."
              />
              <div className="flex flex-col gap-[0.5rem]">
                <div role="radiogroup" aria-label="How hard the model thinks" className="flex flex-col">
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
                                    className="flex items-center justify-between gap-[1rem] border-b border-[var(--to-border)] py-[0.875rem] text-left transition-colors hover:bg-[color-mix(in_srgb,var(--foreground)_2%,transparent)]"
                                  >
                                    <span className="flex min-w-0 flex-1 flex-col gap-[0.0625rem]">
                                      <span className="flex items-baseline gap-[0.375rem]">
                                        <span className={`text-[0.8125rem] ${active ? "text-foreground" : "text-ink-2"}`}>
                                          {spec.label}
                                        </span>
                                        <span className="lb-mono text-[0.625rem] uppercase tracking-[0.05em] text-ink-3">
                                          {spec.hint} · {spec.cost}
                                        </span>
                                      </span>
                                      <span className="text-[0.75rem] leading-[1.5] text-ink-3">{spec.detail}</span>
                                    </span>
                                    {/* A radio, drawn: filled and ringed when chosen. */}
                                    <span
                                      aria-hidden
                                      className={`flex size-3.5 shrink-0 items-center justify-center rounded-full border ${
                                        active ? "border-[var(--to-accent)]" : "border-[var(--to-border-strong)]"
                                      }`}
                                    >
                                      {active && <span className="size-[0.375rem] rounded-full bg-[var(--to-accent)]" />}
                                    </span>

                                  </button>
                                );
                              })}
                            </div>

                            <p className="text-[0.6875rem] leading-[1.55] text-ink-3">
                              {mode === "live" && model && !/gemini/i.test(model)
                                ? "Claude does not expose a thinking level here, so this changes how the report is read, not how hard the model reasons."
                                : "Holding the send button climbs from here for a single run; letting go sends at that level."}
                            </p>
              </div>
            </section>

            <section hidden={section !== "connectors"} aria-label="Connectors">
              <PanelHeading
                title="Connectors"
                sub="What this deployment is running on, as the server reports it."
                aside={
                  <span className="shrink-0 pt-[0.375rem] text-[0.6875rem] text-ink-3">
                    {connectors.filter((c) => c.on).length} of {connectors.length} on
                  </span>
                }
              />
              <ConnectorCards
                            connectors={connectors}
                            note="These cards are this deployment's own facts, read from the server. There is nothing to toggle here — the repo, the host, the model key and the store are the operator's settings, some of them changeable in Your model above."
                          />
            </section>

            <section hidden={section !== "data"} aria-label="Your data">
              <PanelHeading
                title="Delete your data"
                sub="Everything below is about this browser. Nothing here reaches the server."
                aside={
                  <span className="shrink-0 pt-[0.375rem] text-[0.6875rem] text-ink-3">
                    {usage ? `${usage.keys} keys · ${formatBytes(usage.bytes)}` : "…"}
                  </span>
                }
              />
              <div className="flex flex-col gap-[0.5rem]">
                <p className="text-[0.8125rem] leading-[1.55] text-ink-2">
                              Every chat, plan, report and pasted key, gone from this browser in one go. Chats can
                              be deleted one at a time from the list; this clears all of them at once.
                            </p>
                            <p className="text-[0.75rem] leading-[1.55] text-ink-3">
                              {storage === "supabase"
                                ? "Reports you chose to keep are also on the server. This clears this browser; ask the operator to remove the stored copies."
                                : "Nothing is stored on the server, so this is everything."}
                            </p>

                            <div className="flex flex-wrap items-center gap-[0.5rem]">
                              <DeleteButton
                                tile={28}
                                className="rounded-[0.375rem]"
                                onConfirm={() => {
                                  const removed = eraseLocal();
                                  setErased(removed);
                                  setUsage({ keys: 0, bytes: 0 });
                                  setDraft((d) => ({ ...d, key: "" }));
                                  onErased();
                                }}
                                onCancel={() => undefined}
                              />
                              <span className="text-[0.75rem] text-ink-3">
                                {erased === null
                                  ? "Hold to delete everything"
                                  : erased === 0
                                    ? "There was nothing stored."
                                    : `Deleted ${erased} ${erased === 1 ? "key" : "keys"}. Reloading…`}
                              </span>
                            </div>
              </div>
            </section>

            <section hidden={section !== "about"} aria-label="About">
              <PanelHeading title="About" sub="Load-Bearing finds the assumptions a plan rests on." />
              <ul className="flex flex-col gap-[8px] text-[0.9375rem]">
                <li>
                  <a href="/terms" className="inline-flex items-center gap-[8px] text-foreground underline decoration-[var(--to-border-strong)] underline-offset-2 hover:decoration-foreground">
                    Terms
                  </a>
                </li>
                <li>
                  <a href="/privacy" className="inline-flex items-center gap-[8px] text-foreground underline decoration-[var(--to-border-strong)] underline-offset-2 hover:decoration-foreground">
                    Privacy
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.rareui.com"
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-[8px] text-ink-2 underline decoration-[var(--to-border-strong)] underline-offset-2 hover:decoration-foreground"
                  >
                    Components from Rare UI
                  </a>
                </li>
              </ul>
            </section>
          </div>
        </div>
      </div>

      <p className="mt-[1rem] px-[0.25rem] text-[0.625rem] leading-[1.5] text-ink-3">
        Components from{" "}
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

/** A panel's heading: what this section is, in one sentence, and its aside. */
function PanelHeading({
  title,
  sub,
  aside,
}: {
  title: string;
  sub: string;
  aside?: ReactNode;
}) {
  return (
    <div className="mb-[1rem] flex items-start justify-between gap-[1rem] border-b border-[var(--to-border)] pb-[1rem]">
      <div className="min-w-0">
        <h2 className="text-[1.125rem] font-medium leading-[1.3] text-foreground">{title}</h2>
        <p className="mt-[0.25rem] text-[0.8125rem] leading-[1.5] text-ink-3">{sub}</p>
      </div>
      {aside}
    </div>
  );
}

/** A setting shown as a row: the name on the left, its value on the right. */
function FactRow({
  label,
  value,
  tone,
  mono,
}: {
  label: string;
  value: string;
  tone: "ok" | "off";
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-[1rem] border-b border-[var(--to-border)] py-[0.875rem] last:border-b-0">
      <span className="text-[0.875rem] text-foreground">{label}</span>
      <span
        className={`min-w-0 truncate text-right text-[0.8125rem] ${tone === "ok" ? "text-ink-2" : "text-ink-3"} ${
          mono ? "font-mono" : ""
        }`}
        title={value}
      >
        {value}
      </span>
    </div>
  );
}

/** `gemini-3.8-flash` reads better as `Gemini 3.8 Flash`. */
function prettyModel(model: string): string {
  return model
    .split("-")
    .map((part) =>
      /^\d/.test(part) ? part : part.charAt(0).toUpperCase() + part.slice(1)
    )
    .join(" ");
}

/** Where a key comes from, and what it costs — one click each, no scavenger hunt. */
function KeyLinks() {
  const links = [
    { label: "Get a free Gemini key", href: "https://aistudio.google.com/apikey" },
    { label: "Anthropic API keys", href: "https://console.anthropic.com/settings/keys" },
    { label: "OpenAI API keys", href: "https://platform.openai.com/api-keys" },
    { label: "OpenRouter keys", href: "https://openrouter.ai/keys" },
    { label: "NVIDIA API keys", href: "https://build.nvidia.com/settings/api-keys" },
  ];
  return (
    <ul className="flex flex-wrap gap-x-[0.75rem] gap-y-[0.125rem]">
      {links.map((link) => (
        <li key={link.href}>
          <a
            href={link.href}
            target="_blank"
            rel="noreferrer noopener"
            className="flex items-center gap-[0.1875rem] text-[0.6875rem] text-ink-3 hover:text-foreground"
          >
            <ChevronRight aria-hidden className="size-3 shrink-0" />
            {link.label}
            <ExternalLink aria-hidden className="size-2.5 shrink-0 opacity-60" />
          </a>
        </li>
      ))}
    </ul>
  );
}
