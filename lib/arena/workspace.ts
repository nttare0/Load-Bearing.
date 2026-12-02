/**
 * The app shell's modes.
 *
 * Every workspace route is the same screen with a different configuration:
 * which modality is being compared, how many models are in play, and what the
 * composer suggests. The model names are the leaders from the captured
 * snapshots, so the selector reflects the same dated picture as the
 * leaderboards.
 */

export type ModeKind = "battle" | "side-by-side" | "direct" | "max" | "agent";

export type Modality = "text" | "image" | "search" | "video" | "code" | "agent";

export type Mode = {
  /** Route below the site root. The empty string is the home page. */
  path: string;
  /** Tab and metadata title. */
  title: string;
  kind: ModeKind;
  modality: Modality;
  /** The line the hero sets. */
  hero: string;
  lede: string;
  placeholder: string;
  /** What the send button says. */
  action: string;
  suggestions: string[];
  models: string[];
};

const TEXT_MODELS = [
  "Gemini 4 Carbon (High)",
  "Claude Opus 5.5 (High)",
  "Gemini 4 Argon (High)",
  "Muse Wonder (Max)",
  "GPT-6.1 Sol (Max)",
  "Gemini 3.8 Flash (High)",
];

const IMAGE_MODELS = [
  "GPT-Image-2.5 Sunburst",
  "GPT-Image-2.5 Flare",
  "MAI-Image-2.7",
  "Gemini Nano Banana 2.1",
  "Seedream 5.5",
  "Muse Image",
];

const SEARCH_MODELS = [
  "Amazon-Web-Search-Agent",
  "Qwen3.8-Max",
  "GPT-5.6 Sol (xHigh)",
  "Claude Opus 4.6 (Search)",
  "GPT-5.5 (Search)",
  "Grok 4.5",
];

const VIDEO_MODELS = [
  "Gemini Omni 1.2 Flash",
  "kling-4.0-20261103",
  "MiniMax H3",
  "Grok Imagine Video 1.5",
  "Wan 3.0",
  "Sora 2 Pro",
];

const CODE_MODELS = [
  "Claude Fable 5.2 (xHigh)",
  "Claude Opus 5.5 (Max)",
  "Gemini 4 Carbon (High)",
  "GPT-6.2 Sol (Max)",
  "Qwen4-Max (xHigh)",
  "GPT-6.1 Terra (Max)",
];

const AGENT_MODELS = [
  "Claude Fable 5.2 (Max)",
  "Claude Opus 5.5 (Max)",
  "Gemini 4 Neon (xHigh)",
  "Gemini 4 Carbon (High)",
  "GPT-6 Astra (Max)",
  "Gemini 4 Hydrogen (xHigh)",
];

const TEXT_SUGGESTIONS = [
  "Explain a hard idea simply",
  "Compare two ways to solve a problem",
  "Draft a short essay on city trees",
  "Find the bug in this function",
];

const IMAGE_SUGGESTIONS = [
  "A paper-cut city at dusk",
  "Studio portrait, soft window light",
  "Isometric room in pastel colours",
  "A product shot on rough stone",
];

const SEARCH_SUGGESTIONS = [
  "What changed in AI this week?",
  "Compare the leading note-taking apps",
  "Find recent papers on retrieval",
  "Plan a weekend in Lisbon",
];

const VIDEO_SUGGESTIONS = [
  "A paper boat crossing a still pond",
  "Slow push-in on a rainy forest",
  "Time-lapse of a city at dawn",
  "A cat watching rain from a window",
];

const CODE_SUGGESTIONS = [
  "Build a pricing page",
  "Create a dashboard with charts",
  "Make a small browser game",
  "Turn a screenshot into a page",
];

const AGENT_SUGGESTIONS = [
  "Suggest improvements to my repo",
  "Summarise this week's important emails",
  "Organise my Drive files",
  "Connect more apps",
];

const MAX_SUGGESTIONS = [
  "Plan a product launch",
  "Research a topic and write a brief",
  "Design a small app",
  "Analyse a spreadsheet",
];

const BATTLE: Pick<Mode, "kind" | "action"> = { kind: "battle", action: "Send" };
const SIDE: Pick<Mode, "kind" | "action"> = { kind: "side-by-side", action: "Send to both" };
const DIRECT: Pick<Mode, "kind" | "action"> = { kind: "direct", action: "Send" };

function textMode(path: string, title: string, pick: Pick<Mode, "kind" | "action">): Mode {
  const hero =
    pick.kind === "battle"
      ? "The frontier, compared."
      : pick.kind === "side-by-side"
        ? "Pick both models. See which one you prefer."
        : "One model, no vote.";
  const lede =
    pick.kind === "battle"
      ? "Two anonymous models answer every prompt. Vote for the answer that helps, and the vote counts toward the public rankings."
      : pick.kind === "side-by-side"
        ? "You choose the two models and their names stay visible. Votes here are collected for research but do not move the public rankings."
        : "Talk to a single model you choose. There is nothing to compare and nothing to vote on.";
  return {
    path,
    title,
    modality: "text",
    hero,
    lede,
    placeholder: "Ask anything",
    suggestions: TEXT_SUGGESTIONS,
    models: TEXT_MODELS,
    ...pick,
  };
}

function imageMode(path: string, title: string, pick: Pick<Mode, "kind" | "action">): Mode {
  return {
    path,
    title,
    modality: "image",
    hero: "Describe the image. Vote on the result.",
    lede: "Image models draw the same prompt. Compare the results and pick the one that matches what you had in mind.",
    placeholder: "Describe an image",
    suggestions: IMAGE_SUGGESTIONS,
    models: IMAGE_MODELS,
    ...pick,
  };
}

function searchMode(path: string, title: string, pick: Pick<Mode, "kind" | "action">): Mode {
  return {
    path,
    title,
    modality: "search",
    hero: "Ask a question that needs the web.",
    lede: "Search models look things up before they answer. Compare the answers, and check the sources they used.",
    placeholder: "Ask something that needs fresh information",
    suggestions: SEARCH_SUGGESTIONS,
    models: SEARCH_MODELS,
    ...pick,
  };
}

function codeMode(path: string, title: string, pick: Pick<Mode, "kind" | "action">): Mode {
  return {
    path,
    title,
    modality: "code",
    hero: "Describe what to build. Vote on the result.",
    lede: "Coding models turn a prompt into a working app. Run both, try them, and vote for the one you would keep.",
    placeholder: "Describe what to build",
    suggestions: CODE_SUGGESTIONS,
    models: CODE_MODELS,
    ...pick,
  };
}

const MODE_LIST: Mode[] = [
    textMode("", "Chat", BATTLE),
    textMode("chat", "Chat", BATTLE),
    textMode("side-by-side", "Side by Side", SIDE),
    textMode("direct", "Direct", DIRECT),
    {
      path: "max",
      title: "Max",
      kind: "max",
      modality: "text",
      hero: "One prompt, the right model.",
      lede: "Max routes each prompt to a model suited to it, so you do not have to choose one first.",
      placeholder: "Ask anything",
      action: "Send",
      suggestions: MAX_SUGGESTIONS,
      models: [],
    },
    textMode("text", "Text", BATTLE),
    textMode("text/side-by-side", "Text · Side by Side", SIDE),
    textMode("text/direct", "Text · Direct", DIRECT),
    imageMode("image", "Image", BATTLE),
    imageMode("image/side-by-side", "Image · Side by Side", SIDE),
    imageMode("image/direct", "Image · Direct", DIRECT),
    searchMode("search", "Search", BATTLE),
    searchMode("search/side-by-side", "Search · Side by Side", SIDE),
    searchMode("search/direct", "Search · Direct", DIRECT),
    {
      path: "video",
      title: "Video",
      kind: "battle",
      modality: "video",
      hero: "Describe a shot. Pick the better take.",
      lede: "Video models generate from the same prompt. Watch both and vote for the one that works.",
      placeholder: "Describe a video",
      action: "Send",
      suggestions: VIDEO_SUGGESTIONS,
      models: VIDEO_MODELS,
    },
    codeMode("code", "Code", BATTLE),
    codeMode("code/side-by-side", "Code · Side by Side", SIDE),
    codeMode("code/direct", "Code · Direct", DIRECT),
    {
      path: "agent",
      title: "Agent",
      kind: "agent",
      modality: "agent",
      hero: "Give an agent a task.",
      lede: "Agents plan, use tools and work through a task in steps. Connect the apps you use and let it run.",
      placeholder: "Describe the task",
      action: "Start task",
      suggestions: AGENT_SUGGESTIONS,
      models: AGENT_MODELS,
    },
];

export const MODES: Record<string, Mode> = Object.fromEntries(MODE_LIST.map((mode) => [mode.path, mode]));

export function getMode(path: string): Mode | undefined {
  return MODES[path];
}

/** The apps an agent can be connected to in the live product. */
export const CONNECTORS = [
  "Gmail",
  "Google Drive",
  "Calendar",
  "GitHub",
  "Vercel",
  "Supabase",
  "Linear",
] as const;

/** The modes listed in the sidebar, in the order they appear. */
export const SIDEBAR_MODES: readonly { path: string; label: string; icon: ModeIcon }[] = [
  { path: "chat", label: "Chat", icon: "chat" },
  { path: "side-by-side", label: "Side by Side", icon: "columns" },
  { path: "direct", label: "Direct", icon: "direct" },
  { path: "max", label: "Max", icon: "max" },
  { path: "text", label: "Text", icon: "text" },
  { path: "image", label: "Image", icon: "image" },
  { path: "search", label: "Search", icon: "search" },
  { path: "video", label: "Video", icon: "video" },
  { path: "code", label: "Code", icon: "code" },
  { path: "agent", label: "Agent", icon: "agent" },
];

export type ModeIcon = "chat" | "columns" | "direct" | "max" | "text" | "image" | "search" | "video" | "code" | "agent";

/** The leaderboard each modality's votes feed. */
export const LEADERBOARD_FOR_MODALITY: Record<Modality, { path: string; label: string }> = {
  text: { path: "/leaderboard/chat/text", label: "Text Arena" },
  image: { path: "/leaderboard/image/text-to-image", label: "Text-to-Image Arena" },
  search: { path: "/leaderboard/chat/search", label: "Search Arena" },
  video: { path: "/leaderboard/video/text-to-video", label: "Text-to-Video Arena" },
  code: { path: "/leaderboard/code/webdev", label: "Code Arena" },
  agent: { path: "/leaderboard/agent", label: "Agent Arena" },
};

/** The three ways to compare within a modality, when it has them. */
export const VARIANTS: readonly { kind: ModeKind; label: string; suffix: string }[] = [
  { kind: "battle", label: "Battle", suffix: "" },
  { kind: "side-by-side", label: "Side by Side", suffix: "/side-by-side" },
  { kind: "direct", label: "Direct", suffix: "/direct" },
];

/** The base path of each modality's battle mode. */
export const MODALITY_BASE: Record<Modality, string> = {
  text: "",
  image: "image",
  search: "search",
  video: "video",
  code: "code",
  agent: "agent",
};

/** The modality strip shown above the composer. */
export const MODALITIES: readonly { modality: Modality; label: string }[] = [
  { modality: "text", label: "Text" },
  { modality: "image", label: "Image" },
  { modality: "search", label: "Search" },
  { modality: "video", label: "Video" },
  { modality: "code", label: "Code" },
  { modality: "agent", label: "Agent" },
];

/**
 * A mode that must exist. A missing one is a mistake in this file, not a
 * request for a 404, so it throws rather than returning nothing.
 */
export function requireMode(path: string): Mode {
  const mode = MODES[path];
  if (!mode) throw new Error(`Unknown workspace mode: "${path}"`);
  return mode;
}
