/**
 * Copy for the two changelog pages.
 *
 * Each entry is a fact the source published on that date, restated in this
 * clone's words. Model names are kept as written because they identify
 * something specific.
 */

export type ChangelogEntry = { date: string; items: readonly string[] };

export const LEADERBOARD_CHANGELOG = {
  title: "Leaderboard Changelog",
  lede: "New models, new arenas and changes to the method, by date.",
  note: "A snapshot of the entries published in November 2026.",
  entries: [
    {
      date: "2026-11-30",
      items: [
        "Seedream 5.5 joined the Text-to-Image, Single-Image Edit and Multi-Image Edit leaderboards.",
        "kling-4.0-20261103 joined the Text-to-Video and Multi-Image Edit leaderboards.",
      ],
    },
    {
      date: "2026-11-24",
      items: [
        "The Arena 3D leaderboard went live, ranking models on the Code Arena battles where the prompt asked for a 3D result.",
      ],
    },
    {
      date: "2026-11-22",
      items: [
        "Inkling 2 Mini joined the Agent Arena Index, Code Arena: WebDev and Text Arena.",
        "Gemini 4 Neon (xHigh) joined the Agent Arena Index.",
      ],
    },
    {
      date: "2026-11-20",
      items: ["Recraft V4.1 Flash joined the Text-to-Image leaderboard."],
    },
    {
      date: "2026-11-19",
      items: [
        "GPT-6.2 Astra (Max) and GPT-6.2 Sol (Max) joined the Coding Index.",
        "Kimi K3.1 Pro (Max), GPT-6.1 Terra (Max) and Hy4 joined the Image-to-WebDev leaderboard.",
        "GPT-6.1 Terra (Max) also joined Text and Vision; Claude Fable 5.2 (Max) joined Text and Vision; GPT-6.2 Astra (Max) joined Text and Search.",
      ],
    },
    {
      date: "2026-11-18",
      items: [
        "The Agent Arena leaderboard was refreshed: a topline index, six focused indexes, scores anchored across releases, and a toggle for raw signal scores.",
        "The Confirmed Success signal was renamed Task Completion, and the Tool Hallucination signal was retired.",
        "Amazon-Web-Search-Agent joined Search. GPT-6.2 Astra (Max) and GPT-6.2 Sol (Max) joined WebDev and the Agent Arena Index.",
      ],
    },
    {
      date: "2026-11-17",
      items: [
        "MAI-Image-2.7 joined Text-to-Image and both image-edit leaderboards.",
        "The Alignment Index gained broader coverage, independent cross-checking by judges from several labs, and clearer boundaries for ambiguous cases.",
      ],
    },
  ] satisfies ChangelogEntry[],
};

export const PRODUCT_CHANGELOG = {
  title: "Product Changelog",
  lede: "Notable changes to the product: new features, updates and launches.",
  note: "A snapshot of the entries published from May to October 2026.",
  entries: [
    {
      date: "2026-10-27",
      items: [
        "Connectors in Agent Mode: Gmail, Vercel, Supabase, Google Drive, Calendar, Linear and more can be connected so an agent can read and act across services in a single task.",
      ],
    },
    {
      date: "2026-10-21",
      items: ["Image battles are live in Agent Mode for qualifying prompts: pick between two images and vote on the one you prefer."],
    },
    {
      date: "2026-10-08",
      items: [
        "The Arena Alignment Index launched, measuring safety and alignment in real-world use across three signals: unauthorized actions, false attribution and deceptive completion.",
      ],
    },
    {
      date: "2026-08-26",
      items: [
        "GitHub in Agent Mode: connect repositories to code, push changes and open pull requests from the browser, with a diff panel that tracks changes in real time.",
      ],
    },
    {
      date: "2026-08-17",
      items: ["Agent Arena leaderboard improvements: task cost, a new agent Pareto view and new categories."],
    },
    {
      date: "2026-07-30",
      items: ["AutoEval went live: a new evaluation methodology that ranks models with reward models built on millions of real Arena preferences."],
    },
    {
      date: "2026-07-14",
      items: ["Factuality: models are ranked by the factual accuracy of their responses as well as by human preference."],
    },
    {
      date: "2026-07-02",
      items: ["Fullstack Code Arena: databases, authentication, third-party integrations and deployments, to build and ship production-ready applications."],
    },
    {
      date: "2026-06-04",
      items: ["Agent Mode: agentic capabilities so people can get more done."],
    },
    {
      date: "2026-05-08",
      items: ["Seven new web-development categories in Code Arena."],
    },
    {
      date: "2026-05-05",
      items: ["Multimodal Max: search, vision, image generation, image editing and front-end coding."],
    },
  ] satisfies ChangelogEntry[],
};
