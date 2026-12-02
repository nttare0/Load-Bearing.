import type { Metadata } from "next";

import { LegalDocument } from "@/components/site/legal-document";
import { LEGAL_DOCUMENTS } from "@/lib/arena/content/legal";
import { pageMetadata } from "@/lib/metadata";

const document = LEGAL_DOCUMENTS["privacy-policy"];

export const metadata: Metadata = pageMetadata({
  title: document.title,
  description: "What this site would collect, why, and what a visitor can ask for. Placeholder content, not legal text.",
  path: "/privacy-policy",
  kicker: "Legal",
});

export default function Page() {
  return <LegalDocument document={document} />;
}
