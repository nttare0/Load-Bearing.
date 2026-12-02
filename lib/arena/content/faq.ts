/** Copy for `/faq`. Same topics as the source's FAQ, written for this clone. */

export type FaqItem = { q: string; a: string[]; link?: { label: string; href: string; external?: boolean } };

export type FaqSection = { id: string; title: string; items: FaqItem[] };

export const FAQ = {
  title: "FAQ",
  lede: "How votes become rankings, what happens to your conversations, and how each mode works.",
  sections: [
    {
      id: "transparency",
      title: "Transparency & privacy",
      items: [
        {
          q: "How does my vote change the rankings?",
          a: [
            "Votes are turned into ratings with the Bradley-Terry model, a statistical method for paired comparisons. It is related to Elo, but it uses every vote at once and can take extra features into account, such as style control.",
            "The more people vote, the more stable and representative the ranking becomes.",
          ],
          link: {
            label: "Bradley-Terry model",
            href: "https://en.wikipedia.org/wiki/Bradley%E2%80%93Terry_model",
            external: true,
          },
        },
        {
          q: "What do you do to protect my privacy?",
          a: [
            "The privacy policy sets out what is collected, how it is used and when it is shared, including the use of aggregated or de-identified data.",
            "The practical advice is simpler: do not put anything sensitive into a prompt.",
          ],
          link: { label: "Privacy Policy", href: "/privacy-policy" },
        },
        {
          q: "How is my conversation data used, and why is some of it public?",
          a: [
            "Conversations may be used to run the service, improve it and advance research on reliable AI. Some are released in public research datasets, and some are shared with model providers for private evaluation.",
            "Anything shared publicly or with a provider is de-identified first. Public data is released so that results can be checked independently.",
          ],
          link: { label: "Datasets on Hugging Face", href: "https://huggingface.co/lmarena-ai", external: true },
        },
      ],
    },
    {
      id: "battle",
      title: "Battle mode",
      items: [
        {
          q: "What happens when I vote in a battle?",
          a: [
            "The vote joins the pool used to compute the ratings, and the models are reshuffled for the next round. Only votes cast while the models were anonymous count toward the leaderboard.",
          ],
        },
        {
          q: "Are the models really anonymous?",
          a: [
            "Yes. Names are hidden until you vote, which keeps the comparison fair. They are revealed straight after, so you can see which model you preferred.",
          ],
        },
        {
          q: "Can I keep going with more prompts and votes?",
          a: [
            "As many as you like. Two things to expect: context may not carry over when the matchup changes, and the models are resampled after each vote even if you stay in the same chat.",
          ],
        },
        {
          q: "What are the models that show up under codenames?",
          a: [
            "Providers test pre-release models on the platform, often before they appear anywhere else. A model may show up under a codename or alias while it is still being shaped.",
          ],
        },
        {
          q: "Do codenamed models appear on the leaderboard?",
          a: [
            "Only once a model has been released publicly and meets the leaderboard policy. It is then listed under its real name.",
          ],
          link: { label: "Leaderboard policy", href: "/blog/policy" },
        },
        {
          q: "Where can I read about the method?",
          a: ["The research paper describes the statistical approach in detail."],
          link: { label: "Read the paper", href: "https://arxiv.org/abs/2403.04132", external: true },
        },
      ],
    },
    {
      id: "side-by-side",
      title: "Side by Side mode",
      items: [
        {
          q: "What happens when I vote in Side by Side?",
          a: [
            "You choose the models yourself and their names stay visible, so the matchup is not anonymous. Those votes do not affect the public rankings, but the prompts and choices are still collected for research.",
          ],
        },
      ],
    },
    {
      id: "direct",
      title: "Direct mode",
      items: [
        {
          q: "What happens in Direct mode?",
          a: [
            "You talk to one model you picked, and there is no vote. As in Side by Side, prompts are collected for research.",
          ],
        },
      ],
    },
    {
      id: "contributing",
      title: "Supporting & contributing",
      items: [
        {
          q: "Can I get the evaluation data for research?",
          a: [
            "Part of the anonymised voting data is shared with researchers: prompt text, voting outcomes and model pairings. Full conversation logs are not released, for privacy and methodological reasons.",
          ],
          link: { label: "Datasets on Hugging Face", href: "https://huggingface.co/lmarena-ai", external: true },
        },
        {
          q: "Who takes part in these evaluations?",
          a: [
            "Students, researchers, developers and curious people from everywhere. The point is that evaluation reflects a wide range of real experience, not only expert opinion.",
          ],
        },
        {
          q: "How is Arena funded?",
          a: [
            "Through AI Evaluations, a commercial service for enterprises, model labs and developers that is grounded in real-world human feedback.",
          ],
          link: { label: "AI Evaluations", href: "/blog/ai-evaluations" },
        },
      ],
    },
  ] satisfies FaqSection[],
} as const;
