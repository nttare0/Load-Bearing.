import type { Metadata } from "next";

import { Changelog } from "@/components/site/changelog";
import { PRODUCT_CHANGELOG } from "@/lib/arena/content/changelog";
import { pageMetadata } from "@/lib/metadata";

const document = PRODUCT_CHANGELOG;

export const metadata: Metadata = pageMetadata({
  title: document.title,
  description: "Notable changes to the product: new features, updates and launches.",
  path: "/company/product-changelog",
  kicker: "Changelog",
});

export default function Page() {
  return <Changelog document={document} />;
}
