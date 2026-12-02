"use client";

import { ArrowRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { CONNECTORS, LEADERBOARD_FOR_MODALITY, type Mode } from "@/lib/arena/workspace";

/** What the live product would do with a submitted prompt, by mode. */
const WHAT_NEXT: Record<Mode["kind"], string> = {
  battle: "two anonymous models would answer this prompt, and your vote would count toward the public rankings",
  "side-by-side": "both models you chose would answer this prompt, with their names visible",
  direct: "the model you chose would answer this prompt",
  max: "the router would pick a model for this prompt and send it there",
  agent: "an agent would plan the task, use the tools it needs and work through it",
};

/**
 * The composer.
 *
 * It behaves like the real thing up to the point of sending: the prompt is
 * validated, the error is shown next to the field, and a model can be picked
 * where the mode allows it. Submitting does not call a model — this clone has
 * none — and says so instead of showing a fake answer.
 */
export function Composer({ mode }: { mode: Mode }) {
  const fieldId = useId();
  const errorId = useId();
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [modelA, setModelA] = useState(mode.models[0] ?? "");
  const [modelB, setModelB] = useState(mode.models[1] ?? mode.models[0] ?? "");

  const leaderboard = LEADERBOARD_FOR_MODALITY[mode.modality];
  const picks = mode.kind === "side-by-side" ? 2 : mode.kind === "direct" || mode.kind === "agent" ? 1 : 0;

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = prompt.trim();
    if (!value) {
      setError("Write a prompt first.");
      return;
    }
    if (value.length > 4000) {
      setError(`That prompt is ${value.length} characters. Keep it under 4,000.`);
      return;
    }
    setError(null);
    setSubmitted(value);
  }

  return (
    <div>
      <form onSubmit={onSubmit} noValidate className="rounded-xl border border-line bg-surface p-3">
        <label htmlFor={fieldId} className="sr-only">
          {mode.placeholder}
        </label>
        <Textarea
          id={fieldId}
          name="prompt"
          rows={3}
          value={prompt}
          placeholder={mode.placeholder}
          onChange={(event) => {
            setPrompt(event.target.value);
            if (error) setError(null);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="min-h-24 resize-y border-0 p-2 shadow-none focus-visible:ring-0"
        />

        <div className="mt-2 flex flex-wrap items-center gap-2">
          {picks >= 1 ? (
            <ModelPicker label={picks === 2 ? "Model A" : "Model"} value={modelA} options={mode.models} onChange={setModelA} />
          ) : null}
          {picks === 2 ? <ModelPicker label="Model B" value={modelB} options={mode.models} onChange={setModelB} /> : null}
          {mode.kind === "battle" ? (
            <span className="rounded-md bg-surface-2 px-2.5 py-1.5 text-sm text-ink-2">Two anonymous models</span>
          ) : null}
          {mode.kind === "max" ? (
            <span className="rounded-md bg-surface-2 px-2.5 py-1.5 text-sm text-ink-2">Model chosen by the router</span>
          ) : null}

          <Button type="submit" className="ml-auto">
            {mode.action}
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </form>

      {error ? (
        <p id={errorId} role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {submitted ? (
        <div role="status" className="mt-4 rounded-lg border border-line bg-surface p-4">
          <p className="font-medium text-ink">No model was called.</p>
          <p className="mt-1 text-sm text-ink-2">
            This is a static interface. In the live product, {WHAT_NEXT[mode.kind]}. Nothing you type here leaves this page.
          </p>
          <blockquote className="mt-3 border-l-2 border-line-strong pl-3 text-sm text-ink-3">{submitted}</blockquote>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href={leaderboard.path}>{leaderboard.label} leaderboard</Link>
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSubmitted(null)}>
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        {mode.suggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => {
              setPrompt(suggestion);
              setError(null);
              setSubmitted(null);
            }}
            className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
          >
            {suggestion}
          </button>
        ))}
      </div>

      {mode.kind === "agent" ? (
        <p className="mt-4 text-sm text-ink-3">
          Connectors in the live product: {CONNECTORS.join(", ")}.
        </p>
      ) : null}
    </div>
  );
}

function ModelPicker({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" aria-label={`${label}: ${value || "choose"}`}>
          <span className="max-w-[12rem] truncate">
            <span className="text-ink-3">{label}: </span>
            {value || "Choose"}
          </span>
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel>{label}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option} value={option}>
              {option}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
