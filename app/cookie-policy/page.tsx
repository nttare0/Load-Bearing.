import type { Metadata } from "next";

import { LegalDocument } from "@/components/site/legal-document";
import { LEGAL_DOCUMENTS } from "@/lib/arena/content/legal";
import { pageMetadata } from "@/lib/metadata";

const document = LEGAL_DOCUMENTS["cookie-policy"];

export const metadata: Metadata = pageMetadata({
  title: document.title,
  description: "Which cookies and storage a deployment would use, and how consent works. Placeholder content, not legal text.",
  path: "/cookie-policy",
  kicker: "Legal",
});

export default function Page() {
  return <LegalDocument document={document} />;
}
