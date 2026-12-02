import type { Metadata } from "next";

import { Changelog } from "@/components/site/changelog";
import { LEADERBOARD_CHANGELOG } from "@/lib/arena/content/changelog";
import { pageMetadata } from "@/lib/metadata";

const document = LEADERBOARD_CHANGELOG;

export const metadata: Metadata = pageMetadata({
  title: document.title,
  description: "New models, new arenas and changes to the method, by date.",
  path: "/company/leaderboard-changelog",
  kicker: "Changelog",
});

export default function Page() {
  return <Changelog document={document} />;
}
