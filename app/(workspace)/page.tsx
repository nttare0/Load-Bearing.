import type { Metadata } from "next";

import { WorkspaceView } from "@/components/workspace/workspace-view";
import { requireMode } from "@/lib/arena/workspace";
import { pageMetadata } from "@/lib/metadata";

const mode = requireMode("");

export const metadata: Metadata = pageMetadata({
  title: "Compare the AI frontier",
  description: mode.lede,
  path: "/",
  kicker: mode.title,
});

export default function HomePage() {
  return <WorkspaceView mode={mode} />;
}
