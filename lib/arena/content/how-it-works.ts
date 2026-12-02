/** Copy for `/how-it-works`. Written for this clone; the source's wording is not reused. */

export type LinkItem = { label: string; href: string; external?: boolean };

export const HOW_IT_WORKS = {
  title: "How it works",
  lede: "Every prompt, every comparison and every vote feeds one public ranking. Here is the loop.",
  steps: [
    {
      title: "Write a prompt",
      body: "Type what you want to know, make or build, and pick the tool that fits: text, image, search, video, code or an agent. The prompt is recorded so the comparison stays fair and can be reproduced.",
    },
    {
      title: "Compare two answers",
      body: "In battle mode two anonymous models answer the same prompt. Read both, check the details, and decide which one actually helps.",
    },
    {
      title: "Vote for the better one",
      body: "Your vote goes into the public ranking. A share of that feedback also reaches the teams building the models, which is how a weak answer becomes a better one.",
    },
    {
      title: "See who it was",
      body: "The model names are revealed after you vote. Keep the conversation going, or start again with a new matchup.",
    },
  ],
  transparency: {
    title: "Transparency & privacy",
    body: [
      "Since March 2024 the community has tested proprietary and open models from large labs and small teams, including pre-release models. Feedback from those battles shapes how new models are refined and released.",
      "The platform publishes how it scores models, what it does with conversation data, and the rules that decide which models appear on the leaderboards.",
    ],
    links: [
      { label: "Terms of Use", href: "/terms-of-use" },
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Leaderboard policy", href: "/blog/policy" },
    ] satisfies LinkItem[],
  },
  research: {
    title: "Open research",
    body: [
      "Arena has published the largest collection of organic human preferences on generative models. The datasets are free to download, and the papers behind the methods are public.",
    ],
    links: [
      { label: "Datasets on Hugging Face", href: "https://huggingface.co/lmarena-ai", external: true },
      { label: "Chatbot Arena paper (ICML 2024)", href: "https://openreview.net/forum?id=3MW8GKNyzI", external: true },
      { label: "LMSYS-Chat-1M paper", href: "https://arxiv.org/abs/2309.11998", external: true },
      {
        label: "LLM-as-a-judge paper (NeurIPS 2023)",
        href: "https://papers.nips.cc/paper_files/paper/2023/hash/91f18a1287b398d378ef22505bf41832-Abstract-Datasets_and_Benchmarks.html",
        external: true,
      },
      { label: "Prompt-to-Leaderboard (ICML 2025)", href: "https://openreview.net/forum?id=7VPRrzFEN8", external: true },
      { label: "Arena-Hard (ICML 2025)", href: "https://openreview.net/forum?id=KfTf9vFvSn", external: true },
      { label: "RouteLLM (ICLR 2025)", href: "https://openreview.net/forum?id=8sSqNntaMr", external: true },
      {
        label: "Vision Arena dataset (CVPR 2025)",
        href: "https://openaccess.thecvf.com/content/CVPR2025/html/Chou_VisionArena_230k_Real_World_User-VLM_Conversations_with_Preference_Labels_CVPR_2025_paper.html",
        external: true,
      },
      {
        label: "Adversarial attacks on leaderboards (ICML 2025)",
        href: "https://openreview.net/forum?id=zf9zwCRKyP",
        external: true,
      },
      { label: "Search Arena (NeurIPS 2025)", href: "https://arxiv.org/abs/2506.05334", external: true },
      { label: "Over-refusal benchmarking (ICML 2025)", href: "https://openreview.net/forum?id=obYVdcMMIT", external: true },
      { label: "Style control analysis", href: "/blog/style-control" },
      { label: "Sentiment control analysis", href: "/blog/sentiment-control" },
      { label: "Prompt freshness", href: "/blog/freshness" },
    ] satisfies LinkItem[],
  },
} as const;
