/** Copy for `/careers`. */

export const CAREERS = {
  title: "Careers",
  lede: "Help build the place where the AI frontier is measured.",
  intro: [
    "Arena is a small team working on a large question: how do you know which model is actually better? The answer we keep coming back to is to ask people, at scale, and to publish the result.",
    "The work is part research, part product and part infrastructure. A change to a scoring method can move a leaderboard that millions of people read, and a change to the interface can change what gets voted on.",
  ],
  values: {
    title: "What we value",
    items: [
      {
        title: "Open by default",
        body: "Scores, methods and datasets are published so that anyone can check the work.",
      },
      {
        title: "Measure what matters",
        body: "A number is only useful if it changes a decision. We would rather ship a few metrics that people act on than many that they do not.",
      },
      {
        title: "Community first",
        body: "The people who vote are the product. Their time and their data deserve care.",
      },
      {
        title: "Small team, large questions",
        body: "We keep the team small enough that everyone can see the whole problem.",
      },
    ],
  },
  teams: {
    title: "Teams",
    items: ["Engineering", "Research", "Product", "Design", "Operations"],
  },
  openings: {
    title: "Open roles",
    body: "This clone does not mirror live openings or benefits. The current list is on the source site.",
    cta: "View openings on arena.ai",
  },
} as const;
