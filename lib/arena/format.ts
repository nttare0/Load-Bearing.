/**
 * Formatting and label helpers shared by the leaderboard and blog views.
 *
 * Everything here is pure, so the server components can call it while
 * rendering and the tests can call it directly.
 */

const integer = new Intl.NumberFormat("en-US");

/** 9,241,799 */
export function formatCount(value: number): string {
  return integer.format(value);
}

/** 1,527 */
export function formatScore(value: number): string {
  return integer.format(value);
}

/** $0.09, $17.97, or N/A when the source had no cost for the model. */
export function formatCost(value: number | null): string {
  if (value === null) return "N/A";
  return `$${value.toFixed(2)}`;
}

/** 37.9 min */
export function formatMinutes(value: number): string {
  return `${value.toFixed(1)} min`;
}

/** "2026-11-22" -> "Nov 22, 2026". Dates are calendar dates, never local time. */
export function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "Claude Fable 5 (High)" or "Claude Opus 4.7" when there is no variant. */
export function modelLabel(model: string, variant: string): string {
  return variant ? `${model} (${variant})` : model;
}

/**
 * The lab behind a model, by name prefix.
 *
 * The source pages show a lab logo next to each model; a clone cannot reuse
 * those images, so the lab is written out instead. Only labs that are a matter
 * of public record are listed — an unknown model simply has no lab.
 */
const LABS: readonly (readonly [prefix: string, lab: string])[] = [
  ["Gemini", "Google"],
  ["gemini", "Google"],
  ["Gemma", "Google"],
  ["Veo", "Google"],
  ["Imagen", "Google"],
  ["GPT", "OpenAI"],
  ["ChatGPT", "OpenAI"],
  ["Sora", "OpenAI"],
  ["o1", "OpenAI"],
  ["o3", "OpenAI"],
  ["o4", "OpenAI"],
  ["Claude", "Anthropic"],
  ["Muse", "Meta"],
  ["Llama", "Meta"],
  ["Qwen", "Alibaba"],
  ["Wan", "Alibaba"],
  ["Grok", "xAI"],
  ["MAI-", "Microsoft"],
  ["Seedream", "Bytedance"],
  ["Seedance", "Bytedance"],
  ["Dreamina", "Bytedance"],
  ["Hy4", "Tencent"],
  ["Hunyuan", "Tencent"],
  ["MiniMax", "MiniMax"],
  ["Hailuo", "MiniMax"],
  ["Kimi", "Moonshot"],
  ["ERNIE", "Baidu"],
  ["GLM", "Zhipu"],
  ["MiMo", "Xiaomi"],
  ["DeepSeek", "DeepSeek"],
  ["Granite", "IBM"],
  ["NVIDIA", "NVIDIA"],
  ["Amazon", "Amazon"],
  ["Mistral", "Mistral"],
  ["Sonar", "Perplexity"],
  ["FLUX", "Flux"],
  ["SkyReels", "SkyReels"],
  ["Recraft", "Recraft"],
  ["Krea", "Krea"],
  ["Ideogram", "Ideogram"],
  ["Reve", "Reve"],
  ["kling", "Kuaishou"],
  ["Kling", "Kuaishou"],
  ["HiDream", "HiDream"],
  ["Runway", "Runway"],
  ["Luma", "Luma"],
  ["Diffbot", "Diffbot"],
  ["Step", "StepFun"],
  ["Vidu", "ShengShu"],
];

export function labOf(model: string): string | null {
  const match = LABS.find(([prefix]) => model.startsWith(prefix));
  return match ? match[1] : null;
}
