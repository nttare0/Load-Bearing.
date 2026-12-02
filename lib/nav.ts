/** Navigation, in one place so the header, the footer and the sidebar agree. */

export type NavLink = { href: string; label: string; external?: boolean };

export const PRIMARY_NAV: NavLink[] = [
  { href: "/leaderboard", label: "Leaderboards" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/faq", label: "FAQ" },
  { href: "/blog", label: "Blog" },
  { href: "/company/about", label: "About" },
  { href: "/careers", label: "Careers" },
];

export const FOOTER_NAV: { title: string; links: NavLink[] }[] = [
  {
    title: "Product",
    links: [
      { href: "/chat", label: "Chat" },
      { href: "/side-by-side", label: "Side by Side" },
      { href: "/direct", label: "Direct" },
      { href: "/max", label: "Max" },
      { href: "/image", label: "Image" },
      { href: "/search", label: "Search" },
      { href: "/video", label: "Video" },
      { href: "/code", label: "Code" },
      { href: "/agent", label: "Agent" },
    ],
  },
  {
    title: "Leaderboards",
    links: [
      { href: "/leaderboard", label: "All leaderboards" },
      { href: "/leaderboard/chat/text", label: "Text Arena" },
      { href: "/leaderboard/code/webdev", label: "Code Arena" },
      { href: "/leaderboard/image/text-to-image", label: "Image Arena" },
      { href: "/leaderboard/video/text-to-video", label: "Video Arena" },
      { href: "/leaderboard/agent", label: "Agent Arena" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/company/about", label: "About" },
      { href: "/careers", label: "Careers" },
      { href: "/blog", label: "Blog" },
      { href: "/company/product-changelog", label: "Product changelog" },
      { href: "/company/leaderboard-changelog", label: "Leaderboard changelog" },
      { href: "/resources/agent-arena-signals", label: "Agent Arena signals" },
      { href: "/how-it-works", label: "How it works" },
      { href: "/faq", label: "FAQ" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy-policy", label: "Privacy Policy" },
      { href: "/terms-of-use", label: "Terms of Use" },
      { href: "/cookie-policy", label: "Cookie Policy" },
    ],
  },
];

/** True when `pathname` is the link's page or a page below it. */
export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
