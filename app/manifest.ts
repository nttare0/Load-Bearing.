import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

/**
 * The web app manifest. Next serves `app/manifest.ts` at
 * `/manifest.webmanifest` and links it from every page automatically.
 *
 * Colours match the `themeColor` viewport entries in `app/layout.tsx` so the
 * installed app's chrome is the same surface the browser tabs already get.
 * The single SVG icon is the same mark as `app/icon.svg` / `app/apple-icon.png`
 * (that file themes itself for light and dark via `prefers-color-scheme`).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    lang: "en",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f9f9f9",
    theme_color: "#f9f9f9",
    categories: ["productivity"],
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
