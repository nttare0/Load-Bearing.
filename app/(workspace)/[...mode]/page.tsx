import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { WorkspaceView } from "@/components/workspace/workspace-view";
import { WORKSPACE_ROUTES } from "@/lib/arena/routes";
import { getMode } from "@/lib/arena/workspace";
import { pageMetadata } from "@/lib/metadata";

/**
 * Every app-shell route except the home page: one screen, configured by the
 * path. The route list is fixed, so an unknown path is a 404 without running
 * the page.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return WORKSPACE_ROUTES.filter(Boolean).map((path) => ({ mode: path.split("/") }));
}

type Params = Promise<{ mode: string[] }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { mode: segments } = await params;
  const mode = getMode(segments.join("/"));
  if (!mode) return {};
  return pageMetadata({
    title: mode.title,
    description: mode.lede,
    path: `/${mode.path}`,
    kicker: "Arena",
  });
}

export default async function ModePage({ params }: { params: Params }) {
  const { mode: segments } = await params;
  const mode = getMode(segments.join("/"));
  if (!mode) notFound();
  return <WorkspaceView mode={mode} />;
}
