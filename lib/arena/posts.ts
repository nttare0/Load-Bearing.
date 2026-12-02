/**
 * The blog inventory: every post in the source's blog sitemap, newest first by
 * the date each page shows.
 *
 * Two kinds of entry live here, and the difference is visible on the page:
 *
 * - `captured: true` — the post's listing entry was captured, so its title,
 *   publication date, author and categories are the source's own. The summary
 *   and body are written for this clone; the source's wording is not reused.
 * - `captured: false` — only the URL and the sitemap's last-modified date were
 *   captured. The title is read from the slug, the categories are this clone's
 *   own guess from the title, and the page says the article text is missing
 *   rather than inventing it.
 */

export const BLOG_CATEGORIES = ["news", "research", "product"] as const;

export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<BlogCategory, string> = {
  news: "News",
  research: "Research",
  product: "Product",
};

export type Post = {
  slug: string;
  title: string;
  /** Publication date, when the listing showed one. */
  date?: string;
  /** The sitemap's last-modified date; shown when there is no publication date. */
  updated?: string;
  author: string;
  categories: BlogCategory[];
  captured: boolean;
  /** One or two sentences for cards and the meta description. */
  summary: string;
  /** Paragraphs for the article view. Empty for entries that were not captured. */
  body: string[];
  featured?: boolean;
};

const TEAM = "Arena Team";

export const POSTS: Post[] = [
  {
    slug: "introducing-the-arena-3d-leaderboard",
    title: "Introducing the Arena 3D Leaderboard",
    date: "2026-11-24",
    author: TEAM,
    categories: ["product"],
    captured: true,
    featured: true,
    summary: "A new leaderboard ranks models on the Code Arena battles where the prompt asked for something three-dimensional.",
    body: [
      "The 3D leaderboard narrows Code Arena down to the battles where the prompt explicitly asked for a 3D result: games, worlds, simulations and small apps. Models are ranked by the same community votes that drive every other arena.",
      "It sits beside the existing web-development categories, so a model that is strong at a landing page and weak at a physics sandbox no longer has one score hiding the other.",
    ],
  },
  {
    slug: "how-ai-is-changing-our-design-process",
    title: "How AI Is Changing Our Design Process",
    updated: "2026-11-23",
    author: TEAM,
    categories: ["product"],
    captured: false,
    summary: "A note from the Arena design team on how AI tools fit into the way they work.",
    body: [],
  },
  {
    slug: "introducing-the-agent-arena-index",
    title: "Introducing the Agent Arena Index",
    date: "2026-11-18",
    author: TEAM,
    categories: ["product"],
    captured: true,
    summary: "One index for agentic performance, built from the work people actually hand to agents, plus six narrower indexes beside it.",
    body: [
      "The Agent Arena Index rolls four signals — task completion, praise versus complaint, steerability and bash reliability — into a single score, so models can be compared on whether they finish real work rather than on one benchmark.",
      "Six focused indexes sit alongside it: agentic work, coding, chat, task outcomes, tool use and steering. Scores are anchored to a set of established models, so a model's number does not fall just because the field average moved, and the raw signal scores are available with a toggle.",
    ],
  },
  {
    slug: "interaction-as-a-judge",
    title: "Interaction as a Judge",
    date: "2026-11-13",
    author: TEAM,
    categories: ["research"],
    captured: true,
    summary: "A research post on evaluating a model from the whole exchange with a person, not from one reply in isolation.",
    body: [
      "The post introduces Interaction as a Judge, an approach to evaluation that looks at the full exchange between a person and a model — the turns, the corrections and the tools used along the way — rather than scoring a single answer on its own.",
      "The method and its results are in the original article; this clone captured the listing entry only.",
    ],
  },
  {
    slug: "factuality-in-arena",
    title: "Factuality",
    date: "2026-07-14",
    author: TEAM,
    categories: ["product", "research"],
    captured: true,
    summary: "Models are ranked by the factual accuracy of their answers as well as by human preference.",
    body: [
      "Factuality adds a second axis to the leaderboards. Alongside the preference votes, responses are assessed for factual accuracy, so a model that people like but that gets things wrong can be seen for both.",
    ],
  },
  {
    slug: "arena-leaderboard-dataset",
    title: "Arena Leaderboard Dataset",
    date: "2026-04-02",
    author: TEAM,
    categories: ["research"],
    captured: true,
    summary: "A dataset of leaderboard results, published for researchers to analyse.",
    body: [
      "The post announces a dataset of Arena leaderboard results, released so that researchers can study how the rankings evolve and reproduce analyses of them.",
      "The schema and download are described in the original article; this clone captured the listing entry only.",
    ],
  },
  {
    slug: "series-b",
    title: "Measuring the AI Frontier for Real-World Alignment: Arena's $200 Million Series B",
    date: "2026-10-08",
    author: TEAM,
    categories: ["news"],
    captured: true,
    summary: "Arena raises a $200 million Series B at a $3.1 billion valuation and introduces the Arena Alignment Index.",
    body: [
      "The round funds the next stage of the evaluation platform and the research behind it. It is announced together with the Arena Alignment Index, a measure of how closely frontier models act in line with what people intend.",
      "The index tracks three failure signals from real sessions: unauthorized actions, false attribution to the user, and deceptive completion. It is published next to the Agent Arena Index rather than folded into it.",
    ],
  },
  {
    slug: "ai-alignment-index",
    title: "Introducing the Arena Alignment Index",
    date: "2026-10-08",
    author: TEAM,
    categories: ["research"],
    captured: true,
    summary: "A benchmark for the safety and alignment of AI agents in real-world use.",
    body: [
      "The Alignment Index measures how well an agent's actions line up with what the user intended. It follows three signals from real sessions: unauthorized actions, false attribution to the user, and deceptive completion.",
      "Each signal is the share of sessions flagged for that failure, adjusted for conversation length. The index runs from 0 to 100, and higher is better.",
    ],
  },
  {
    slug: "connectors-in-agent-mode",
    title: "Connectors in Agent Mode",
    date: "2026-10-27",
    author: TEAM,
    categories: ["product"],
    captured: true,
    summary: "Connect everyday tools to Agent Mode so an agent can read and act across services in a single task.",
    body: [
      "Connectors bring Gmail, Vercel, Supabase, Google Drive, Calendar, Linear and more into Agent Mode. The agent can read from those services and take actions in them as part of one task, which makes longer, real-world jobs possible from start to finish.",
    ],
  },
  {
    slug: "agent-arena-methodology",
    title: "Agent Arena Methodology",
    date: "2026-10-15",
    author: TEAM,
    categories: ["product", "research"],
    captured: true,
    summary: "How the Agent Arena leaderboard is built: what is measured, how sessions are scored and how the index is assembled.",
    body: [
      "The post documents the methodology behind Agent Arena: the signals drawn from real sessions, how each is scored at the level of a turn, task, call or session, and how they are combined into the index.",
      "The signal definitions are kept on a separate reference page so they can be read without the paper.",
    ],
  },
  {
    slug: "max-router-tops-agent-arena",
    title: "Max Router Tops Agent Arena",
    date: "2026-10-14",
    author: TEAM,
    categories: ["product"],
    captured: true,
    summary: "The Max router takes the top spot on the Agent Arena leaderboard.",
    body: [
      "The post reports that the Max router ranks first on Agent Arena, and looks at how routing across models compares with any single model on agentic tasks.",
      "The measurements are in the original article; this clone captured the listing entry only.",
    ],
  },
  {
    slug: "llm-judge-self-preference",
    title: "LLM Judge Self-Preference",
    date: "2026-10-06",
    author: TEAM,
    categories: ["research"],
    captured: true,
    summary: "A study of whether model-based judges prefer their own outputs.",
    body: [
      "The post examines self-preference in LLM judges: the tendency of a model to rate its own answers more highly than a person would, and what that means for automatic evaluation.",
      "The measurements are in the original article; this clone captured the listing entry only.",
    ],
  },
  {
    slug: "post-training-text-to-image-models",
    title: "Post-Training Text-to-Image Models",
    date: "2026-10-05",
    author: TEAM,
    categories: ["research"],
    captured: true,
    summary: "A research post on what post-training does to text-to-image models, judged by human preference.",
    body: [
      "The post looks at how post-training changes text-to-image models, using human preference data to see what improves and what regresses.",
      "The method and results are in the original article; this clone captured the listing entry only.",
    ],
  },
  {
    slug: "academic-partnerships-program-first-cohort",
    title: "Academic Partnerships Program: First Cohort",
    updated: "2026-09-01",
    author: TEAM,
    categories: ["news"],
    captured: false,
    summary: "The first cohort of the Academic Partnerships Program.",
    body: [],
  },
  {
    slug: "academic-program-fall-2026",
    title: "Academic Program: Fall 2026",
    updated: "2026-09-01",
    author: TEAM,
    categories: ["news"],
    captured: false,
    summary: "The fall 2026 round of the academic program.",
    body: [],
  },
  {
    slug: "coding-agents-harness-tax",
    title: "The Harness Tax of Coding Agents",
    date: "2026-09-18",
    author: TEAM,
    categories: ["research"],
    captured: true,
    summary: "How much of a coding agent's measured performance belongs to the model, and how much to the tooling around it.",
    body: [
      "The post studies the harness tax: the gap between what a model can do and what it does inside a given agent scaffold, and how that gap distorts comparisons between coding agents.",
      "The experiments are in the original article; this clone captured the listing entry only.",
    ],
  },
  {
    slug: "coding-in-agent-mode",
    title: "More Advanced Coding Features in Agent Mode with GitHub",
    date: "2026-08-26",
    author: TEAM,
    categories: ["product"],
    captured: true,
    summary: "Connect a GitHub repository to Agent Mode, push changes and open pull requests without leaving the browser.",
    body: [
      "Agent Mode can now connect to GitHub repositories, so an agent can write code, push changes and open pull requests from the browser. A dedicated diff panel shows the code changing in real time.",
    ],
  },
  {
    slug: "agent-categories-and-cost",
    title: "Agent Arena Leaderboard Improvements",
    date: "2026-08-17",
    author: TEAM,
    categories: ["product"],
    captured: true,
    summary: "Task cost, a new agent Pareto view and new task categories arrive on the Agent Arena leaderboard.",
    body: [
      "The update adds the cost of a task to the Agent Arena leaderboard, introduces a Pareto view that plots index score against cost, and adds new task categories so agents can be compared on the kind of work they were given.",
    ],
  },
  {
    slug: "autoeval-scores",
    title: "AutoEval",
    date: "2026-07-30",
    author: TEAM,
    categories: ["product"],
    captured: true,
    summary: "A new evaluation method that ranks models with reward models trained on millions of real Arena preferences.",
    body: [
      "AutoEval ranks models using reward models built on millions of real preference votes from Arena users. It is a new way to evaluate rather than a new tab: the same community data, scored automatically.",
    ],
  },
  {
    slug: "fullstack-code-arena",
    title: "Fullstack Code Arena",
    date: "2026-07-02",
    author: TEAM,
    categories: ["product"],
    captured: true,
    summary: "Code Arena grows up: databases, authentication, third-party integrations and deployments.",
    body: [
      "Fullstack Code Arena lets models build and deploy production-ready applications, with databases, authentication, third-party integrations and hosting handled inside the arena.",
    ],
  },
  {
    slug: "arena-100m-revenue",
    title: "Arena Reaches $100M in 8 Months",
    date: "2026-06-29",
    author: "Anastasios Angelopoulos",
    categories: ["news"],
    captured: true,
    summary: "Arena passes a $100 million annualized run rate eight months after launching its commercial product.",
    body: [
      "The milestone is driven by more than 10 million monthly users, who have contributed over 700 million conversations and more than 82 million votes — by the company's account the largest human-preference dataset for AI evaluation.",
      "The figures are the company's own, as reported in the post.",
    ],
  },
  {
    slug: "agent-mode",
    title: "Agent Mode",
    date: "2026-06-04",
    author: TEAM,
    categories: ["product"],
    captured: true,
    summary: "Agent Mode gives models agentic capabilities so people can get more done.",
    body: [
      "Agent Mode is the agentic side of Arena: models that can plan, use tools and carry a task through several steps. The post introduces the mode and what it can do.",
    ],
  },
  {
    slug: "lmarena-community-updates-looking-ahead",
    title: "LMArena Community Updates: Looking Ahead",
    updated: "2025-06-13",
    author: TEAM,
    categories: ["news"],
    captured: false,
    summary: "Community updates from LMArena and what the team is planning next.",
    body: [],
  },
  {
    slug: "new-categories-code-arena",
    title: "Seven New Categories for Web Development in Code Arena",
    date: "2026-05-08",
    author: TEAM,
    categories: ["product"],
    captured: true,
    summary: "Code Arena's web-development leaderboard splits into seven new categories.",
    body: [
      "The web-development arena gained seven new categories, so models can be compared on the kind of site or app being built instead of on one blended score.",
    ],
  },
  {
    slug: "multimodal-max",
    title: "Multimodal Max",
    date: "2026-05-05",
    author: TEAM,
    categories: ["product"],
    captured: true,
    summary: "Max gains search, vision, image generation, image editing and front-end coding.",
    body: [
      "Multimodal Max expands what the Max router can do: search, vision, image generation, image editing and front-end coding all become available through the same entry point.",
    ],
  },
  {
    slug: "march-2026-arena-updates",
    title: "March 2026: Arena Updates across Product, Leaderboard Rankings & Research",
    date: "2026-03-31",
    author: TEAM,
    categories: ["news", "product"],
    captured: true,
    summary: "A monthly roundup of new rankings across document, video, text and code, with the month's product and research notes.",
    body: [
      "March brought new rankings for document, video, text and code models. The roundup collects the month's leaderboard changes, the best-performing models in each arena and the trends behind them.",
    ],
  },
  {
    slug: "inside-bullshitbench",
    title: "Inside BullshitBench: AI Models and Nonsense Detection",
    date: "2026-03-18",
    author: "Peter Gostev",
    categories: ["news"],
    captured: true,
    summary: "A benchmark for whether models push back on a false premise instead of answering the question anyway.",
    body: [
      "Hallucination is well documented. Less studied is the habit of accepting a broken premise and then producing a confident, detailed answer to a question that has no valid answer. BullshitBench measures whether a model challenges the premise or plays along.",
      "More than 80 models from the major providers were tested, and clear pushback rates range from 2% to 91%.",
    ],
  },
  {
    slug: "arena-rank",
    title: "Arena-Rank",
    date: "2026-02-21",
    author: TEAM,
    categories: ["research"],
    captured: true,
    summary: "A research post introducing Arena-Rank.",
    body: [
      "The post introduces Arena-Rank and explains what it measures. The method is described in the original article; this clone captured the listing entry only.",
    ],
  },
  {
    slug: "image-arena-improvements",
    title: "Image Arena Improvements",
    updated: "2026-02-09",
    author: TEAM,
    categories: ["product"],
    captured: false,
    summary: "Improvements to Image Arena.",
    body: [],
  },
  {
    slug: "arena-explorer",
    title: "Arena Explorer",
    updated: "2026-02-12",
    author: TEAM,
    categories: ["research"],
    captured: false,
    summary: "Arena Explorer, a tool for browsing Arena data.",
    body: [],
  },
  {
    slug: "academic-partnerships-program",
    title: "Supporting Independent Research in AI Evaluation",
    date: "2026-02-10",
    author: TEAM,
    categories: ["research", "news"],
    captured: true,
    summary: "Funding and support for independent research that advances the science of AI evaluation.",
    body: [
      "The Academic Partnerships Program provides funding and support for independent research into the scientific foundations of AI evaluation. It is aimed at researchers working outside the company who want to study human-preference data and evaluation methodology.",
    ],
  },
  {
    slug: "introducing-max",
    title: "Introducing Max",
    date: "2026-02-05",
    author: TEAM,
    categories: ["product", "research"],
    captured: true,
    summary: "Max is Arena's router: it sends each prompt to a model suited to the job.",
    body: [
      "Max sits on top of the arenas and routes a prompt to the model best suited to it. The post introduces the router and how it decides; a later update extended it with search, vision, image generation, image editing and front-end coding.",
    ],
  },
  {
    slug: "video-arena",
    title: "Video Arena",
    updated: "2026-01-28",
    author: TEAM,
    categories: ["product"],
    captured: false,
    summary: "The launch of Video Arena.",
    body: [],
  },
  {
    slug: "lmarena-is-now-arena",
    title: "LMArena is now Arena",
    date: "2026-01-28",
    author: TEAM,
    categories: ["news"],
    captured: true,
    summary: "The platform that began as a PhD research experiment gets a shorter name.",
    body: [
      "What began as a PhD research project comparing language models has grown into something broader, shaped by the people who use it. The post tells that story and explains the new name.",
    ],
  },
  {
    slug: "new-beta",
    title: "New Beta",
    updated: "2026-01-04",
    author: TEAM,
    categories: ["product"],
    captured: false,
    summary: "A new beta release.",
    body: [],
  },
  {
    slug: "series-a",
    title: "Fueling the World's Most Trusted AI Evaluation Platform",
    date: "2026-01-06",
    author: TEAM,
    categories: ["news"],
    captured: true,
    summary: "A $150 million Series A led by Felicis and UC Investments, with a16z, The House Fund, LDVP, Kleiner Perkins, Lightspeed and Laude participating.",
    body: [
      "The round was led by Felicis and UC Investments (University of California), with participation from Andreessen Horowitz, The House Fund, LDVP, Kleiner Perkins, Lightspeed Venture Partners and Laude Ventures.",
    ],
  },
  {
    slug: "arena-expert",
    title: "Arena Expert",
    date: "2025-12-18",
    author: TEAM,
    categories: ["research"],
    captured: true,
    summary: "A research post introducing Arena Expert.",
    body: [
      "The post introduces Arena Expert and explains the idea behind it. The details are in the original article; this clone captured the listing entry only.",
    ],
  },
  {
    slug: "arena-expert-model-comparison",
    title: "Arena Expert: Model Comparison",
    updated: "2025-12-04",
    author: TEAM,
    categories: ["research"],
    captured: false,
    summary: "Comparing models with Arena Expert.",
    body: [],
  },
  {
    slug: "ranking-method",
    title: "Arena's Ranking Method",
    date: "2025-11-14",
    author: TEAM,
    categories: ["research", "news"],
    captured: true,
    summary: "How Arena scores are computed, and why confidence intervals and ties are published beside every ranking.",
    body: [
      "A rigorous, scientifically grounded methodology has been central to the platform since it launched. A key part of it is quantifying uncertainty: confidence intervals are reported next to every score, and the ties those intervals imply are shown in the rankings.",
      "It is the reference to read before quoting a rank. Two models whose intervals overlap are not meaningfully apart.",
    ],
  },
  {
    slug: "code-arena",
    title: "The Next Stage of AI Coding Evaluation Is Here",
    date: "2025-11-12",
    author: "Aryan Vichare",
    categories: ["news"],
    captured: true,
    summary: "Code Arena brings live, head-to-head evaluation to agentic coding in the real world.",
    body: [
      "Code Arena puts coding models in front of real users and real tasks, and ranks them by the votes those users cast. The evaluation happens live, on the work people actually bring, instead of on a fixed benchmark.",
    ],
  },
  {
    slug: "re-introducing-vision-arena-categories",
    title: "Re-introducing Vision Arena Categories",
    updated: "2025-10-03",
    author: TEAM,
    categories: ["product"],
    captured: false,
    summary: "Vision Arena's categories, reintroduced.",
    body: [],
  },
  {
    slug: "ai-evaluations",
    title: "New Product: AI Evaluations",
    date: "2025-09-16",
    author: TEAM,
    categories: ["news"],
    captured: true,
    summary: "A commercial evaluation service for enterprises, model labs and developers, grounded in real human feedback.",
    body: [
      "AI Evaluations offers evaluation services built on real-world human feedback, showing how models actually perform in practice. It is aimed at enterprises, model labs and developers who need to understand model behaviour before they ship.",
    ],
  },
  {
    slug: "policy",
    title: "Leaderboard Policy",
    updated: "2026-09-01",
    author: TEAM,
    categories: ["news"],
    captured: false,
    summary: "The policy that decides which models appear on the public leaderboards.",
    body: [],
  },
  {
    slug: "nano-banana",
    title: "Nano Banana (Gemini 2.5 Flash Image): Try it on LMArena",
    date: "2025-08-27",
    author: TEAM,
    categories: ["news"],
    captured: true,
    summary: "The codename from LMArena testing is revealed as Gemini 2.5 Flash Image.",
    body: [
      "\"Nano-Banana\" was the codename used on LMArena during testing for what is now Gemini 2.5 Flash Image. The post points readers to the image arena to try the model directly.",
    ],
  },
  {
    slug: "introducing-biomedarena",
    title: "Introducing BioMedArena",
    updated: "2025-08-19",
    author: TEAM,
    categories: ["product"],
    captured: false,
    summary: "BioMedArena, an arena for biomedical models.",
    body: [],
  },
  {
    slug: "opendata-july2025",
    title: "Open Data: July 2025",
    updated: "2026-03-02",
    author: TEAM,
    categories: ["news"],
    captured: false,
    summary: "An open-data release from July 2025.",
    body: [],
  },
  {
    slug: "search-arena-update",
    title: "Search Arena Update",
    updated: "2025-08-02",
    author: TEAM,
    categories: ["product"],
    captured: false,
    summary: "An update on Search Arena.",
    body: [],
  },
  {
    slug: "arena",
    title: "Chatbot Arena",
    updated: "2025-08-02",
    author: TEAM,
    categories: ["news"],
    captured: false,
    summary: "The launch of Chatbot Arena.",
    body: [],
  },
  {
    slug: "search-arena",
    title: "Search Arena",
    updated: "2025-08-02",
    author: TEAM,
    categories: ["product"],
    captured: false,
    summary: "The launch of Search Arena.",
    body: [],
  },
  {
    slug: "dataset",
    title: "Dataset",
    updated: "2025-08-02",
    author: TEAM,
    categories: ["research"],
    captured: false,
    summary: "A dataset release.",
    body: [],
  },
  {
    slug: "llm-decontaminator",
    title: "LLM Decontaminator",
    updated: "2025-08-02",
    author: TEAM,
    categories: ["research"],
    captured: false,
    summary: "A decontaminator for LLM benchmark data.",
    body: [],
  },
  {
    slug: "freshness",
    title: "Prompt Freshness",
    updated: "2025-08-02",
    author: TEAM,
    categories: ["research"],
    captured: false,
    summary: "Prompt freshness and benchmark contamination.",
    body: [],
  },
  {
    slug: "llama3",
    title: "Llama 3",
    updated: "2025-08-02",
    author: TEAM,
    categories: ["news"],
    captured: false,
    summary: "Llama 3 arrives on Chatbot Arena.",
    body: [],
  },
  {
    slug: "arena-hard",
    title: "Arena-Hard",
    updated: "2025-08-02",
    author: TEAM,
    categories: ["research"],
    captured: false,
    summary: "Arena-Hard, a benchmark built from hard prompts.",
    body: [],
  },
  {
    slug: "hard-prompts",
    title: "Hard Prompts",
    updated: "2025-08-02",
    author: TEAM,
    categories: ["research"],
    captured: false,
    summary: "A hard-prompts category for the leaderboard.",
    body: [],
  },
  {
    slug: "multimodal",
    title: "Multimodal",
    updated: "2025-08-02",
    author: TEAM,
    categories: ["research"],
    captured: false,
    summary: "Multimodal capabilities in the arena.",
    body: [],
  },
  {
    slug: "extended-arena",
    title: "Extended Arena",
    updated: "2025-08-02",
    author: TEAM,
    categories: ["research"],
    captured: false,
    summary: "An extended arena for evaluating models on longer tasks.",
    body: [],
  },
  {
    slug: "arena-category",
    title: "Arena Category",
    updated: "2025-08-02",
    author: TEAM,
    categories: ["research"],
    captured: false,
    summary: "Arena categories: splitting the leaderboard by task type.",
    body: [],
  },
  {
    slug: "sentiment-control",
    title: "Sentiment Control",
    updated: "2026-03-02",
    author: TEAM,
    categories: ["research"],
    captured: false,
    summary: "Sentiment control in the arena's scoring.",
    body: [],
  },
  {
    slug: "two-year-celebration",
    title: "Two-Year Celebration",
    updated: "2026-03-02",
    author: TEAM,
    categories: ["news"],
    captured: false,
    summary: "Two years of Chatbot Arena.",
    body: [],
  },
  {
    slug: "hello-from-lmarena",
    title: "Hello from LMArena: The Community Platform for Exploring Frontier AI",
    date: "2025-06-23",
    author: TEAM,
    categories: ["news"],
    captured: true,
    summary: "A reintroduction to the platform for the many people who had joined in the preceding months.",
    body: [
      "With a lot of new members in the previous few months, the team wrote a short introduction to what LMArena is and how to take part: ask a question, compare two anonymous answers, vote, and watch the leaderboards move.",
    ],
  },
  {
    slug: "new-lmarena",
    title: "LMArena and The Future of AI Reliability",
    date: "2025-05-27",
    author: TEAM,
    categories: ["news"],
    captured: true,
    summary: "The research project becomes a company, with the same commitment to rigorous, neutral, community-driven evaluation.",
    body: [
      "A month earlier the team had announced that LMArena was becoming a company, to support a growing community platform. This post looks at what comes next and restates the mission: rigorous, neutral, community-driven evaluation.",
    ],
  },
  {
    slug: "webdev-arena",
    title: "WebDev Arena",
    updated: "2025-06-13",
    author: TEAM,
    categories: ["product"],
    captured: false,
    summary: "The launch of WebDev Arena, where models compete to build web apps.",
    body: [],
  },
  {
    slug: "repochat-arena",
    title: "RepoChat Arena",
    updated: "2025-06-13",
    author: TEAM,
    categories: ["product"],
    captured: false,
    summary: "RepoChat Arena, an arena for models working with code repositories.",
    body: [],
  },
  {
    slug: "redteam-arena",
    title: "RedTeam Arena",
    updated: "2025-06-13",
    author: TEAM,
    categories: ["product"],
    captured: false,
    summary: "RedTeam Arena, for adversarial testing of models.",
    body: [],
  },
  {
    slug: "preference-proxy-evaluations",
    title: "Preference Proxy Evaluations",
    updated: "2025-06-13",
    author: TEAM,
    categories: ["research"],
    captured: false,
    summary: "Preference proxy evaluations.",
    body: [],
  },
  {
    slug: "style-control",
    title: "Style Control",
    updated: "2025-06-13",
    author: TEAM,
    categories: ["research"],
    captured: false,
    summary: "Style control: separating how a model writes from how good the answer is.",
    body: [],
  },
  {
    slug: "code-editing-in-copilot-arena-copilot",
    title: "Code Editing in Copilot Arena",
    updated: "2025-06-13",
    author: TEAM,
    categories: ["product"],
    captured: false,
    summary: "Code editing in Copilot Arena.",
    body: [],
  },
  {
    slug: "lmsys-chatbot-arena-kaggle-competition",
    title: "LMSYS Chatbot Arena Kaggle Competition",
    updated: "2025-06-13",
    author: TEAM,
    categories: ["news"],
    captured: false,
    summary: "A Kaggle competition built on Chatbot Arena data.",
    body: [],
  },
  {
    slug: "our-response",
    title: "Our Response",
    updated: "2025-06-13",
    author: TEAM,
    categories: ["news"],
    captured: false,
    summary: "A response from the team.",
    body: [],
  },
  {
    slug: "chatbot-arena-update",
    title: "Chatbot Arena Update",
    updated: "2025-06-13",
    author: TEAM,
    categories: ["news"],
    captured: false,
    summary: "An update on Chatbot Arena.",
    body: [],
  },
  {
    slug: "chatbot-arena-leaderboard-updates-week-8",
    title: "Chatbot Arena Leaderboard Updates: Week 8",
    updated: "2025-06-13",
    author: TEAM,
    categories: ["news"],
    captured: false,
    summary: "Weekly leaderboard updates, week 8.",
    body: [],
  },
  {
    slug: "chatbot-arena-leaderboard-updates-week-4",
    title: "Chatbot Arena Leaderboard Updates: Week 4",
    updated: "2025-06-13",
    author: TEAM,
    categories: ["news"],
    captured: false,
    summary: "Weekly leaderboard updates, week 4.",
    body: [],
  },
  {
    slug: "chatbot-arena-leaderboard-updates-week-2",
    title: "Chatbot Arena Leaderboard Updates: Week 2",
    updated: "2025-06-13",
    author: TEAM,
    categories: ["news"],
    captured: false,
    summary: "Weekly leaderboard updates, week 2.",
    body: [],
  },
  {
    slug: "copilot-arena",
    title: "Copilot Arena",
    updated: "2025-04-14",
    author: TEAM,
    categories: ["product"],
    captured: false,
    summary: "Copilot Arena, an arena for code-completion models.",
    body: [],
  },
  {
    slug: "chatbot-arena-conversation-dataset-release",
    title: "Chatbot Arena Conversation Dataset Release",
    updated: "2025-04-15",
    author: TEAM,
    categories: ["research"],
    captured: false,
    summary: "The release of a Chatbot Arena conversation dataset.",
    body: [],
  },
  {
    slug: "agent-arena-2024",
    title: "Agent Arena 2024",
    updated: "2026-06-01",
    author: TEAM,
    categories: ["product"],
    captured: false,
    summary: "Agent Arena 2024.",
    body: [],
  },
];

/** The date a page shows: the publication date when there is one. */
export function postDate(post: Post): string {
  return post.date ?? post.updated ?? "";
}

const BY_DATE = [...POSTS].sort((a, b) => postDate(b).localeCompare(postDate(a)));

/** Every post, newest first. */
export function sortedPosts(): Post[] {
  return BY_DATE;
}

export function getPost(slug: string): Post | undefined {
  return POSTS.find((post) => post.slug === slug);
}

export function postsInCategory(category: BlogCategory): Post[] {
  return BY_DATE.filter((post) => post.categories.includes(category));
}

export function featuredPost(): Post {
  return BY_DATE.find((post) => post.featured) ?? BY_DATE[0];
}

/** The newest posts from the same category, excluding the post itself. */
export function relatedPosts(post: Post, count = 3): Post[] {
  const sameCategory = BY_DATE.filter(
    (other) => other.slug !== post.slug && other.categories.some((c) => post.categories.includes(c))
  );
  return sameCategory.slice(0, count);
}

/**
 * Cover photographs, by category. These are real photographs (see
 * CREDITS.md); the pool is small, so posts cycle through it by position.
 */
const COVERS: Record<BlogCategory, string[]> = {
  research: [
    "/images/blog/abstract-1.webp",
    "/images/blog/abstract-2.webp",
    "/images/blog/whiteboard-1.webp",
    "/images/blog/whiteboard-2.webp",
  ],
  product: ["/images/blog/code-1.webp", "/images/blog/office-1.webp"],
  news: ["/images/blog/skyline-1.webp", "/images/blog/team-1.webp"],
};

/** What each cover shows, for the image's alt text. */
export const COVER_ALT: Record<string, string> = {
  "/images/blog/abstract-1.webp": "Abstract wavy bands of cream, yellow and dark brown",
  "/images/blog/abstract-2.webp": "Abstract blue and black gradient",
  "/images/blog/whiteboard-1.webp": "A man presents at a whiteboard while three colleagues listen around a table",
  "/images/blog/whiteboard-2.webp": "A woman presents at a whiteboard to three colleagues seated at a table",
  "/images/blog/code-1.webp": "Close-up of a dark code editor showing React component code",
  "/images/blog/office-1.webp": "A tidy desk with a monitor, laptop, plants and warm lamp light",
  "/images/blog/skyline-1.webp": "The San Francisco skyline across the bay at dusk",
  "/images/blog/team-1.webp": "Four colleagues standing together in an office",
};

/**
 * The cover for a post, chosen from its category's pool by a hash of its slug.
 * Hashing the slug rather than the post's position means the listing and the
 * article always show the same photograph.
 */
export function coverFor(post: Post): string {
  const pool = COVERS[post.categories[0] ?? "news"];
  let hash = 0;
  for (const character of post.slug) hash = (hash * 31 + character.charCodeAt(0)) % 1000003;
  return pool[hash % pool.length];
}

/** A post with the cover it displays. */
export type PostWithCover = Post & { cover: string; coverAlt: string };

/** Posts with their cover and its alt text, in display order. */
export function postsWithCovers(posts: Post[]): PostWithCover[] {
  return posts.map((post) => {
    const cover = coverFor(post);
    return { ...post, cover, coverAlt: COVER_ALT[cover] ?? "" };
  });
}
