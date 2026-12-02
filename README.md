# Arena clone

A static clone of [arena.ai](https://arena.ai): every page in both of the
source's sitemaps, every leaderboard and category view, and every blog post.

It reproduces the site's structure and navigation. The copy is written for this
project, no Arena logo or brand asset is used, the leaderboard figures are
labelled as a dated snapshot, and the product routes are interfaces with no
models behind them.

## Running it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run typecheck  # tsc --noEmit
npm test           # route inventory and data checks
```

There is no linter: ESLint is not installed, and `npm run lint` says so.

## What is here

| Route | Count | What it is |
| --- | --- | --- |
| `/`, `/chat`, `/side-by-side`, `/direct`, `/max`, `/text`, `/image`, `/search`, `/video`, `/code`, `/agent` and their variants | 19 | The app shell: one composer screen per mode. Nothing is sent anywhere and no model is called. |
| `/leaderboard` and below | 87 | The leaderboard index, 13 arenas and 72 category views. |
| `/blog` and below | 81 | The blog index, three categories and 77 posts. |
| Content pages | 11 | How it works, FAQ, About, Careers, two changelogs, the Agent Arena signal reference and three legal pages. |
| `/thank-you` | 1 | The confirmation page a form submission lands on. |

196 routes in all. `tests/routes.test.ts` checks the route inventory against the
two source sitemaps and the workspace routes in the source's `robots.txt`, so a
page cannot go missing without a test failing.

## Data

- `lib/arena/leaderboard.ts` — the arenas and their categories.
- `lib/arena/snapshots.ts` — the captured rankings: the top fifteen, the
  highlighted models and the cost frontier for each arena.
- `lib/arena/posts.ts` — all 77 blog posts.
- `lib/arena/content/` — the copy for the content pages.

The figures were captured on **2 December 2026** and do not update. Each page
that shows them says so and links to the source.

### What was and was not captured

- **Leaderboards.** The top fifteen rows, the highlighted models and the cost
  frontier of every arena. The source's other plots (win fraction, average win
  rate, battle count, confidence intervals) are not reproduced.
- **Category views.** Every category URL exists. The category rankings
  themselves were not captured, so each category page shows the arena's overall
  snapshot under a notice.
- **Blog posts.** 35 posts have their listing entry (title, date, author,
  categories). The other 42 have only a URL and a last-modified date; their
  pages say so instead of inventing an article.
- **Legal pages.** Placeholder structure, marked as such. They are not legal
  text and must be replaced before any real deployment.

## Images

Eight photographs from Unsplash, cropped to 16:9 and served as WebP from
`public/images/blog/`. Sources, photographers and how each was verified are in
[`CREDITS.md`](CREDITS.md). `npm run images` rebuilds them from the originals
in `image-search/` (not committed).

## Configuration

Copy `.env.example` to `.env.local`. Everything is optional:

| Variable | Effect |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | The public URL, for canonical links, the sitemap and share cards. Unset, it follows the deployment: the branch host on a preview, the production domain in production. |
| `NEXT_PUBLIC_INDEXABLE` | Set to `0` to keep the deployment out of search engines. |
| `NEXT_PUBLIC_CONTACT_EMAIL` | A real contact address for the footer. Until it is set, the footer shows a marked placeholder. |
| `ALLOWED_DEV_ORIGINS` | Development only: preview hostnames the dev server accepts. |

## Decisions

- **Component system.** shadcn/ui, as `components.json` configures. The Table
  is the official component from `shadcn-ui/ui`
  (`apps/v4/registry/new-york-v4/ui/table.tsx`, blob
  `47ce10b2a4347c9dcdc96b04c8c855d42edbb2a7`), with its `cn` import repointed
  to `@/lib/utils`. The registry was unreachable from the build environment,
  so the component was taken from the source repository instead.
- **Charts.** The top-fifteen chart is a list of bars in HTML and the cost
  frontier is inline SVG. Both render on the server with no client JavaScript,
  and both are followed by a table carrying the same numbers.
- **No analytics.** A clone of somebody else's site should not track its
  visitors, and no provider was chosen. The cookie notice therefore records a
  choice without gating anything.
- **Legal URLs.** The source uses `/privacy-policy` and `/terms-of-use`, and
  those are what the footer links to. `/privacy` and `/terms` redirect to them.
