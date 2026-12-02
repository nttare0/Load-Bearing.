import { ImageResponse } from "next/og";

/**
 * The share card, drawn on request from the page's own title.
 *
 * Every page's metadata points its `og:image` here with its title and kicker,
 * which is how each of the ~196 routes gets its own 1200x630 card from one
 * implementation. The query string is public input, so it is clamped before it
 * is drawn and never rendered as markup.
 */

const INK = "#141413";
const PAPER = "#f7f5f0";
const YELLOW = "#f5c518";
const MUTED = "#6b6862";

const clamp = (value: string | null, max: number) => (value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const title = clamp(params.get("title"), 120) || "Compare the AI frontier";
  const kicker = clamp(params.get("kicker"), 40) || "Arena";

  // Long titles get smaller type rather than being cut off.
  const size = title.length > 90 ? 50 : title.length > 60 ? 58 : 68;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: PAPER,
          color: INK,
          padding: 72,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <svg width="56" height="56" viewBox="0 0 100 100">
            <rect width="100" height="100" rx="22" fill={INK} />
            <rect x="22" y="46" width="20" height="30" rx="5" fill={PAPER} />
            <rect x="58" y="24" width="20" height="52" rx="5" fill={YELLOW} />
          </svg>
          <div style={{ fontSize: 32, fontWeight: 600, letterSpacing: -0.5 }}>Arena</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 14, height: 14, borderRadius: 7, background: YELLOW }} />
            <div style={{ fontSize: 26, textTransform: "uppercase", letterSpacing: 3, color: MUTED }}>{kicker}</div>
          </div>
          <div style={{ fontSize: size, lineHeight: 1.12, letterSpacing: -1.5, fontWeight: 600, maxWidth: 1000 }}>{title}</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 24, color: MUTED }}>
          <div style={{ width: 40, height: 2, background: INK }} />
          Leaderboards, comparisons and research
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
