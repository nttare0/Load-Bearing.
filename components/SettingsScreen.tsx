"use client";

import { useEffect, useState } from "react";
import { SettingsPage } from "@/components/SettingsPage";
import type { ComposioApp } from "@/components/Connectors";
import { readSettings, llmHeaders, writeSettings, type LlmSettings, type LlmSettings as Settings } from "@/lib/byok";
import { DEFAULT_EFFORT, isEffort, type Effort } from "@/lib/effort";

/**
 * The client half of `/settings`.
 *
 * Everything on the settings page is per-browser — the model key, the thinking
 * level, and the health figures that depend on the key — so the page needs no
 * server render to be correct. It does need the same storage keys the workspace
 * uses, which is the whole reason this wrapper exists rather than copying the
 * load/save logic into the route.
 *
 * Values are read after mount, on purpose: the server's HTML and the client's
 * first render must agree, and localStorage is not available to one of them.
 */
const LS_THINKING = "load-bearing:thinking";

export function SettingsScreen() {
  const [llm, setLlm] = useState<LlmSettings>({ provider: "auto", key: "", remember: true });
  const [thinking, setThinking] = useState<Effort>(DEFAULT_EFFORT);
  const [mode, setMode] = useState<"demo" | "live" | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const [storage, setStorage] = useState<string | null>(null);
  const [composio, setComposio] = useState<{ configured: boolean; host: string } | null>(null);

  useEffect(() => {
    const saved = readSettings();
    setLlm(saved);

    const level = window.localStorage.getItem(LS_THINKING);
    if (isEffort(level)) setThinking(level);

    // Ask with whatever credential this browser holds, so the answer is about
    // the key that will actually be used — not the deployment's.
    fetch("/api/settings", { headers: llmHeaders(saved) })
      .then((r) => r.json())
      .then((data: {
        ai?: "configured" | "demo";
        provider?: string | null;
        model?: string | null;
        storage?: string | null;
        composio?: { configured: boolean; host: string } | null;
      }) => {
        setMode(data.ai === "configured" ? "live" : "demo");
        setModel(data.model ?? data.provider ?? null);
        setStorage(data.storage ?? null);
        setComposio(data.composio ?? null);
      })
      .catch(() => setMode(null));
  }, []);

  /**
   * "+" on a connectors card. Settings has no harness of its own, so the
   * connect goal is handed to the workspace — the one entry point — which
   * picks it up on load and routes it through the composer pipeline's Act
   * destination, approvals included.
   */
  const connectApp = (app: ComposioApp) => {
    try {
      window.localStorage.setItem(
        "load-bearing:pending-goal",
        JSON.stringify({ text: `Connect ${app.name} to my apps`, nonce: Date.now() })
      );
    } catch {
      // A blocked store still leaves the composer itself one line away.
    }
    window.location.href = "/";
  };

  const saveLlm = (next: Settings) => {
    setLlm(next);
    writeSettings(next);
    fetch("/api/settings", { headers: llmHeaders(next) })
      .then((r) => r.json())
      .then((data: { ai?: "configured" | "demo"; model?: string | null; provider?: string | null }) => {
        setMode(data.ai === "configured" ? "live" : "demo");
        setModel(data.model ?? data.provider ?? null);
      })
      .catch(() => undefined);
  };

  const chooseThinking = (effort: Effort) => {
    setThinking(effort);
    try {
      window.localStorage.setItem(LS_THINKING, effort);
    } catch {
      // A preference that cannot be saved is still a preference for this tab.
    }
  };

  return (
    <main className="min-h-dvh">
      <SettingsPage
        settings={llm}
        onChange={saveLlm}
        mode={mode}
        model={model}
        storage={storage}
        composio={composio}
        onConnectApp={connectApp}
        thinking={thinking}
        onThinking={chooseThinking}
        onErased={() => {
          // Everything local is gone, including the workspace list this page
          // reads on mount. A hard navigation is the honest reset: it remounts
          // the workspace with its first-run state rather than leaving this tab
          // holding objects whose storage no longer exists.
          window.location.href = "/";
        }}
      />
    </main>
  );
}
