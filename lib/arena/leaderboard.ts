/**
 * The leaderboard inventory: fifteen arenas and the seventy-two category views
 * below them, exactly as the source sitemap lists them.
 *
 * This file is structure only — titles, questions and the category tree. The
 * numbers live in `snapshots.ts`, keyed by arena path.
 */

export type ArenaGroup = "chat" | "code" | "image" | "video" | "agent";

export type Category = {
  /** Path segment below the arena, e.g. "creative-writing". */
  slug: string;
  title: string;
  /** One line saying what the category selects. */
  blurb: string;
};

export type Arena = {
  /** Path below `/leaderboard`, e.g. "chat/text". */
  path: string;
  /**
   * Where this arena's category views live, when that is not below the arena
   * page. The two image-edit arenas are siblings of their categories:
   * `image/image-edit/single-image` has its categories at
   * `image/image-edit/single-image-<category>`.
   */
  categoryBase?: string;
  group: ArenaGroup;
  title: string;
  /** The tab label; two image-edit arenas share a title, so this tells them apart. */
  shortTitle: string;
  question: string;
  scoreLabel: "Score" | "Index";
  costLabel: string;
  costUnit: "task" | "image" | "video";
  metricLabel: "votes" | "sessions";
  categories: Category[];
};

const cat = (slug: string, title: string, blurb: string): Category => ({ slug, title, blurb });

const TEXT_CATEGORIES: Category[] = [
  cat("chinese", "Chinese", "Chinese-language conversations."),
  cat("coding", "Coding", "Writing, debugging and explaining code."),
  cat("creative-writing", "Creative Writing", "Stories, poetry, scripts and other imaginative work."),
  cat("english", "English", "English-language conversations."),
  cat("exclude-ties", "Exclude Ties", "The overall ranking recomputed without tie votes."),
  cat("expert", "Expert", "Prompts that need specialist knowledge to answer well."),
  cat("french", "French", "French-language conversations."),
  cat("german", "German", "German-language conversations."),
  cat("hard-prompts", "Hard Prompts", "Prompts the community rated as difficult."),
  cat("hard-prompts-english", "Hard Prompts (English)", "Difficult prompts written in English."),
  cat(
    "industry-business-and-management-and-financial-operations",
    "Business, Management & Finance",
    "Work prompts from business, management and financial roles."
  ),
  cat(
    "industry-entertainment-and-sports-and-media",
    "Entertainment, Sports & Media",
    "Work prompts from entertainment, sports and media roles."
  ),
  cat("industry-legal-and-government", "Legal & Government", "Work prompts from legal and government roles."),
  cat(
    "industry-life-and-physical-and-social-science",
    "Life, Physical & Social Science",
    "Work prompts from science and social-science roles."
  ),
  cat("industry-mathematical", "Mathematical", "Work prompts from mathematical roles."),
  cat("industry-medicine-and-healthcare", "Medicine & Healthcare", "Work prompts from medicine and healthcare roles."),
  cat("industry-software-and-it-services", "Software & IT Services", "Work prompts from software and IT roles."),
  cat(
    "industry-writing-and-literature-and-language",
    "Writing, Literature & Language",
    "Work prompts from writing, literature and language roles."
  ),
  cat("instruction-following", "Instruction Following", "Prompts with explicit constraints the answer must satisfy."),
  cat("japanese", "Japanese", "Japanese-language conversations."),
  cat("korean", "Korean", "Korean-language conversations."),
  cat("longer-query", "Longer Query", "Prompts with a lot of context to read."),
  cat("math", "Math", "Arithmetic, algebra, proofs and applied problems."),
  cat("multi-turn", "Multi-Turn", "Conversations that run over several turns."),
  cat("non-english", "Non-English", "Conversations in languages other than English."),
  cat("polish", "Polish", "Polish-language conversations."),
  cat("russian", "Russian", "Russian-language conversations."),
  cat("spanish", "Spanish", "Spanish-language conversations."),
];

const VISION_CATEGORIES: Category[] = [
  cat("captioning", "Captioning", "Describing what is in an image."),
  cat("chinese", "Chinese", "Chinese-language conversations about images."),
  cat("creative-writing", "Creative Writing", "Imaginative writing prompted by an image."),
  cat("diagram", "Diagram", "Reading charts, diagrams and schematics."),
  cat("english", "English", "English-language conversations about images."),
  cat("entity-recognition", "Entity Recognition", "Naming the people, places and objects in an image."),
  cat("homework", "Homework", "Solving problems from a photo of schoolwork."),
  cat("humor", "Humor", "Jokes, memes and visual wordplay."),
  cat("ocr", "OCR", "Reading text out of images."),
];

const WEBDEV_CATEGORIES: Category[] = [
  cat("brand-marketing", "Brand & Marketing", "Sites for brands, campaigns and launches."),
  cat("consumer-product", "Consumer Product", "Product pages and small consumer apps."),
  cat("content-creation-tools", "Content Creation Tools", "Editors, generators and other authoring tools."),
  cat("data-analytics", "Data & Analytics", "Dashboards, charts and data tools."),
  cat("frontend", "Frontend", "Interface-heavy front-end work."),
  cat("fullstack", "Fullstack", "Apps with a back end, data and sign-in."),
  cat("gaming", "Gaming", "Playable browser games."),
  cat("html", "HTML", "Plain HTML pages and documents."),
  cat("react", "React", "Apps built with React."),
  cat("reference-based-design", "Reference-Based Design", "Building from a supplied design or screenshot."),
  cat("simulations", "Simulations", "Physics, maths and other interactive simulations."),
];

const IMAGE_CATEGORIES: Category[] = [
  cat("agentic", "Agentic", "Prompts that need planning or several steps."),
  cat("3d-modeling", "3D Modeling", "Renders and scenes that read as three-dimensional."),
  cat("art", "Art", "Illustration, painting and other art styles."),
  cat("cartoon", "Cartoon", "Cartoons, comics and animation styles."),
  cat("commercial-design", "Commercial Design", "Ads, packaging and brand visuals."),
  cat("photorealistic", "Photorealistic", "Images that read as photographs."),
  cat("portraits", "Portraits", "People and faces."),
  cat("text-rendering", "Text Rendering", "Images that must contain legible text."),
];

/**
 * The image-edit arenas reuse the eight image categories. Each slug carries
 * the arena's prefix so that the two arenas' categories are siblings under
 * `image/image-edit`, which is how the source builds the URLs.
 */
function editCategories(prefix: "single-image" | "multi-image", label: string, tail: string): Category[] {
  return IMAGE_CATEGORIES.map((c) => cat(`${prefix}-${c.slug}`, `${label} · ${c.title}`, `${c.blurb} ${tail}`));
}

const NO_CATEGORIES: Category[] = [];

export const ARENAS: Arena[] = [
  {
    path: "agent",
    group: "agent",
    title: "Agent Arena Index",
    shortTitle: "Agent",
    question: "What is the best agentic model?",
    scoreLabel: "Index",
    costLabel: "Cost per task (P50)",
    costUnit: "task",
    metricLabel: "sessions",
    categories: NO_CATEGORIES,
  },
  {
    path: "chat/text",
    group: "chat",
    title: "Text Arena",
    shortTitle: "Text",
    question: "Which model is the best at everyday chat?",
    scoreLabel: "Score",
    costLabel: "Cost per task (P50)",
    costUnit: "task",
    metricLabel: "votes",
    categories: TEXT_CATEGORIES,
  },
  {
    path: "chat/vision",
    group: "chat",
    title: "Vision Arena",
    shortTitle: "Vision",
    question: "What is the best model for vision tasks?",
    scoreLabel: "Score",
    costLabel: "Cost per task (P50)",
    costUnit: "task",
    metricLabel: "votes",
    categories: VISION_CATEGORIES,
  },
  {
    path: "chat/search",
    group: "chat",
    title: "Search Arena",
    shortTitle: "Search",
    question: "Which model is the best at online search?",
    scoreLabel: "Score",
    costLabel: "Cost per task (P50)",
    costUnit: "task",
    metricLabel: "votes",
    categories: NO_CATEGORIES,
  },
  {
    path: "chat/document",
    group: "chat",
    title: "Document Arena",
    shortTitle: "Document",
    question: "Which model is the best at analyzing documents?",
    scoreLabel: "Score",
    costLabel: "Cost per task (P50)",
    costUnit: "task",
    metricLabel: "votes",
    categories: NO_CATEGORIES,
  },
  {
    path: "code/webdev",
    group: "code",
    title: "Code Arena | WebDev",
    shortTitle: "WebDev",
    question: "Which model is the best at building web apps?",
    scoreLabel: "Score",
    costLabel: "Cost per task (P50)",
    costUnit: "task",
    metricLabel: "votes",
    categories: WEBDEV_CATEGORIES,
  },
  {
    path: "code/image-to-webdev",
    group: "code",
    title: "Code Arena | Image-to-WebDev",
    shortTitle: "Image-to-WebDev",
    question: "Which model is the best at building web apps from images?",
    scoreLabel: "Score",
    costLabel: "Cost per task (P50)",
    costUnit: "task",
    metricLabel: "votes",
    categories: NO_CATEGORIES,
  },
  {
    path: "image/text-to-image",
    group: "image",
    title: "Text-to-Image Arena",
    shortTitle: "Text-to-Image",
    question: "What is the best model for image generation?",
    scoreLabel: "Score",
    costLabel: "Cost per image (P50)",
    costUnit: "image",
    metricLabel: "votes",
    categories: IMAGE_CATEGORIES,
  },
  {
    path: "image/image-edit/single-image",
    categoryBase: "image/image-edit",
    group: "image",
    title: "Image Edit Arena",
    shortTitle: "Single-Image Edit",
    question: "What is the best model for image editing?",
    scoreLabel: "Score",
    costLabel: "Cost per image (P50)",
    costUnit: "image",
    metricLabel: "votes",
    categories: editCategories("single-image", "Single-Image", "Applies to edits of one source image."),
  },
  {
    path: "image/image-edit/multi-image",
    categoryBase: "image/image-edit",
    group: "image",
    title: "Image Edit Arena",
    shortTitle: "Multi-Image Edit",
    question: "What is the best model for editing multiple images?",
    scoreLabel: "Score",
    costLabel: "Cost per image (P50)",
    costUnit: "image",
    metricLabel: "votes",
    categories: editCategories("multi-image", "Multi-Image", "Applies to edits across several source images."),
  },
  {
    path: "video/text-to-video",
    group: "video",
    title: "Text-to-Video Arena",
    shortTitle: "Text-to-Video",
    question: "What is the best model for video generation?",
    scoreLabel: "Score",
    costLabel: "Cost per video (P50)",
    costUnit: "video",
    metricLabel: "votes",
    categories: NO_CATEGORIES,
  },
  {
    path: "video/image-to-video",
    group: "video",
    title: "Image-to-Video Arena",
    shortTitle: "Image-to-Video",
    question: "Which model is the best at turning an image to a video?",
    scoreLabel: "Score",
    costLabel: "Cost per video (P50)",
    costUnit: "video",
    metricLabel: "votes",
    categories: NO_CATEGORIES,
  },
  {
    path: "video/video-edit",
    group: "video",
    title: "Video Edit Arena",
    shortTitle: "Video Edit",
    question: "Which model is the best at editing videos?",
    scoreLabel: "Score",
    costLabel: "Cost per video (P50)",
    costUnit: "video",
    metricLabel: "votes",
    categories: NO_CATEGORIES,
  },
];

export const ARENA_GROUPS: readonly { id: ArenaGroup; label: string; blurb: string }[] = [
  { id: "chat", label: "Chat", blurb: "Text, vision, search and document conversations." },
  { id: "code", label: "Code", blurb: "Building web apps, from a prompt or from a screenshot." },
  { id: "image", label: "Image", blurb: "Generating images and editing one or several." },
  { id: "video", label: "Video", blurb: "Generating video from text or an image, and editing it." },
  { id: "agent", label: "Agent", blurb: "Models that plan, use tools and finish the job." },
];

export function getArena(path: string): Arena | undefined {
  return ARENAS.find((arena) => arena.path === path);
}

/** An arena that must exist; a missing one is a mistake in this file. */
export function requireArena(path: string): Arena {
  const arena = getArena(path);
  if (!arena) throw new Error(`Unknown arena: "${path}"`);
  return arena;
}

export function getCategory(arena: Arena, slug: string): Category | undefined {
  return arena.categories.find((category) => category.slug === slug);
}

/** The path a category view is built on: the arena page unless it says otherwise. */
export function categoryBase(arena: Arena): string {
  return arena.categoryBase ?? arena.path;
}

/** The full path of one category view, e.g. "image/image-edit/single-image-art". */
export function categoryPath(arena: Arena, category: Category): string {
  return `${categoryBase(arena)}/${category.slug}`;
}

/** Every leaderboard path below `/leaderboard`, index first. */
export function leaderboardPaths(): string[] {
  return [
    "leaderboard",
    ...ARENAS.flatMap((arena) => [arena.path, ...arena.categories.map((c) => categoryPath(arena, c))]),
  ];
}

/**
 * Resolves the catch-all segments below `/leaderboard` to an arena and, when
 * the path has one, a category. Unknown paths resolve to `null` so the page
 * can answer with a 404.
 */
export function resolveLeaderboard(segments: string[]): { arena: Arena; category?: Category } | null {
  const path = segments.join("/");
  const arena = getArena(path);
  if (arena) return { arena };

  if (segments.length < 2) return null;
  const categorySlug = segments[segments.length - 1];
  const parent = segments.slice(0, -1).join("/");
  // Several arenas can share a category base — the two image-edit arenas do —
  // so the owner is the one that actually has the category.
  for (const arena of ARENAS) {
    if (categoryBase(arena) !== parent) continue;
    const category = getCategory(arena, categorySlug);
    if (category) return { arena, category };
  }
  return null;
}

/** The title a page uses in its tab and share card; unique per arena. */
export function arenaTitle(arena: Arena): string {
  return arena.title.includes(arena.shortTitle) ? arena.title : `${arena.title} · ${arena.shortTitle}`;
}
