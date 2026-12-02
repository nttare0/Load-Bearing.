import type { NextConfig } from "next";

/**
 * Security headers, sent on every response.
 *
 * Two of the choices below are worth explaining, because a copy-pasted CSP is
 * either useless or breaks the app:
 *
 * **`script-src` keeps `'unsafe-inline'`.** Next's App Router inlines the RSC
 * payload as `<script>` bodies, so a policy without it breaks every page.
 * Closing that gap properly needs a per-request nonce from middleware, which
 * forces every page out of static rendering. This site is entirely static
 * content with no user input rendered as HTML, so the CSP is here to stop
 * *injected* script, which it still does for every external source.
 *
 * **`frame-ancestors 'none'` and `X-Frame-Options: DENY`** both ship: the first is
 * the modern check, the second is what older browsers read. `next dev` skips
 * both, because a hosted preview embeds the dev server in an iframe.
 *
 * `img-src` is local-only: every image is served from `public/`, so the site
 * loads nothing from a third-party host.
 *
 * **`script-src` adds `'unsafe-eval'` in development only.** React's development
 * build uses `eval()` to reconstruct call stacks; without it the browser logs
 * an error on every page and the dev tools degrade. The production build never
 * calls `eval`, so the shipped policy does not include it.
 */
// `next dev` sets this; `next build` and `next start` always run as production.
const isDev = process.env.NODE_ENV === "development";

const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "form-action 'self'",
  ...(isDev ? [] : ["frame-ancestors 'none'"]),
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: CSP },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  ...(isDev ? [] : [{ key: "X-Frame-Options", value: "DENY" }]),
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    // Nothing here needs a device capability, so every one is switched off.
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  // Tells the browser to upgrade any subresource it finds over http. Not sent
  // in development, where the site is served over plain http on localhost.
  ...(isDev ? [] : [{ key: "Upgrade-Insecure-Requests", value: "1" }]),
];

const nextConfig: NextConfig = {
  // Hides the framework and its version from every response.
  poweredByHeader: false,
  // Dev-only: the dev server blocks /_next/* and the HMR socket from any origin
  // that is not localhost, which breaks hot reload behind a cloud preview URL.
  // Set ALLOWED_DEV_ORIGINS to a comma-separated list of preview hostnames.
  allowedDevOrigins: process.env.ALLOWED_DEV_ORIGINS?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    return [
      // The site essentials name `/privacy` and `/terms`; the source site uses
      // `/privacy-policy` and `/terms-of-use`. Both work, and there is one
      // canonical page for each, so search engines see no duplicates.
      { source: "/privacy", destination: "/privacy-policy", permanent: true },
      { source: "/terms", destination: "/terms-of-use", permanent: true },
    ];
  },
};

export default nextConfig;
