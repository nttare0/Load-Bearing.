/** Copy for `/company/about`. Facts as the source states them; the wording is this clone's. */

export const ABOUT = {
  title: "About Arena",
  lede: "Arena is where the AI frontier is measured by the people who use it.",
  mission: {
    title: "Mission",
    body: "Make AI progress measurable by the people it is built for.",
  },
  vision: {
    title: "Vision",
    body: "A world where the best model for a task is known because people chose it, not because a vendor said so.",
  },
  story: {
    title: "How it started",
    body: [
      "Arena began in 2023 as a research project at UC Berkeley with a simple idea: the fairest way to compare language models is to let people compare them. Two anonymous models answer the same prompt, a person picks the better answer, and the votes become a ranking.",
      "The project grew into LMArena, then Arena. What started with text now covers vision, search, documents, code, images, video and agents, and the same rule still applies to all of it: real prompts, real people, public scores.",
    ],
  },
  timeline: [
    { year: "2023", text: "Chatbot Arena launches at UC Berkeley as a research project." },
    { year: "2025", text: "LMArena becomes a company and expands into code, image, video and search." },
    { year: "2026", text: "Renamed Arena. The Agent Arena Index and the Alignment Index launch." },
  ],
  funding: {
    title: "Funding",
    note: "Figures as announced by the company. A snapshot, not a live record.",
    rounds: [
      {
        date: "Jan 2026",
        label: "Series A",
        detail:
          "$150 million, led by Felicis and UC Investments, with Andreessen Horowitz, The House Fund, LDVP, Kleiner Perkins, Lightspeed Venture Partners and Laude Ventures.",
      },
      { date: "Oct 2026", label: "Series B", detail: "$200 million at a $3.1 billion valuation." },
    ],
  },
  community: {
    title: "Take part",
    body: "The leaderboards are open to everyone. Vote, read the method, or check the data.",
    links: [
      { label: "Leaderboards", href: "/leaderboard" },
      { label: "How it works", href: "/how-it-works" },
      { label: "FAQ", href: "/faq" },
      { label: "Blog", href: "/blog" },
      { label: "Careers", href: "/careers" },
    ],
  },
} as const;
