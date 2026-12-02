import type { Metadata } from "next";

import { LegalDocument } from "@/components/site/legal-document";
import { LEGAL_DOCUMENTS } from "@/lib/arena/content/legal";
import { pageMetadata } from "@/lib/metadata";

const document = LEGAL_DOCUMENTS["terms-of-use"];

export const metadata: Metadata = pageMetadata({
  title: document.title,
  description: "The rules for using the service, in plain structure. Placeholder content, not legal text.",
  path: "/terms-of-use",
  kicker: "Legal",
});

export default function Page() {
  return <LegalDocument document={document} />;
}
