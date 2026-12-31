"use client";

/**
 * How `AICitations` is used, shown rather than described.
 *
 * Three live answers: the built-in demo (no props), your own answer split
 * into parts that cite sources by id, and the shape Load-Bearing already
 * has — evidence items mapped onto sources, claims citing them.
 *
 * Hover or tap a chip to preview its source; the claim it backs lights up.
 * The sources pill under the answer expands the numbered list.
 */

import AICitations, {
  type AnswerPart,
  type CitationSource,
} from "@/components/ai-citations";

const SNIPPET_DEMO = `import AICitations from "@/components/ai-citations";

// No props: the built-in demo answer with its sources.
<AICitations />`;

/** An answer about animation performance, citing real pages. */
const PARTS: AnswerPart[] = [
  { text: "Why does the menu stutter on a low-end phone? " },
  {
    text: "Animating width, height, or top forces layout on every frame, and layout is the expensive part.",
    cite: ["mdn-perf"],
  },
  { text: " " },
  {
    text: "Transform and opacity bypass layout and paint, so the compositor can run them on the GPU.",
    cite: ["webdev", "mdn-perf"],
  },
  { text: " And if the user prefers reduced motion, " },
  {
    text: "the media query lets you swap the movement for a fade",
    cite: ["mdn-reduce"],
  },
  { text: "." },
];

const SOURCES: CitationSource[] = [
  {
    id: "mdn-perf",
    title: "CSS and JavaScript animation performance",
    url: "https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/CSS_JavaScript_animation_performance",
    site: "MDN",
    snippet:
      "Properties that trigger layout are expensive to animate. Transforms and opacity can be handed to the GPU.",
  },
  {
    id: "webdev",
    title: "Animations and performance",
    url: "https://web.dev/articles/animations-and-performance",
    site: "web.dev",
    snippet:
      "Stick to transform and opacity where you can. Changing them skips layout and paint, so the compositor can run the animation.",
  },
  {
    id: "mdn-reduce",
    title: "prefers-reduced-motion",
    url: "https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion",
    site: "MDN",
    snippet:
      "Detects whether the user asked the system to minimize non-essential motion.",
  },
];

const SNIPPET_OWN = `// Split the answer where citations belong. cite holds source ids;
// the chip lands after the part's last word, and the part lights up
// while its preview is open.
const parts = [
  { text: "Animating width forces layout every frame.", cite: ["mdn-perf"] },
  { text: " Transforms skip layout and paint entirely.", cite: ["webdev"] },
];

<AICitations parts={parts} sources={sources} />`;

/**
 * Load-Bearing evidence, mapped. The app's evidence items already carry
 * ref, title, url, and snippet — the fields a CitationSource needs.
 */
interface EvidenceItem {
  ref: string;
  title: string;
  url: string;
  snippet: string;
}

const EVIDENCE: EvidenceItem[] = [
  {
    ref: "ev-1",
    title: "Animation performance — MDN",
    url: "https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/CSS_JavaScript_animation_performance",
    snippet:
      "Animating properties that trigger layout is expensive; transforms can be handled by the GPU.",
  },
  {
    ref: "ev-2",
    title: "prefers-reduced-motion — MDN",
    url: "https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion",
    snippet: "Detects whether the user asked the system to minimize non-essential motion.",
  },
];

const EVIDENCE_PARTS: AnswerPart[] = [
  {
    text: "The plan's claim that transform-based animation will keep the menu at 60fps is supported: transforms avoid layout and paint.",
    cite: ["ev-1"],
  },
  { text: " " },
  {
    text: "But the plan says nothing about reduced motion, which the platform can detect and honour.",
    cite: ["ev-2"],
  },
];

const SNIPPET_EVIDENCE = `// Load-Bearing evidence items already fit: ref becomes the id.
const sources = evidence.map((e) => ({
  id: e.ref, title: e.title, url: e.url, snippet: e.snippet,
}));
const parts = claims.map((c) => ({ text: c.claim, cite: c.basisRefs }));

<AICitations parts={parts} sources={sources} />`;

function Snippet({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-[var(--to-radius-sm)] border border-[var(--to-border)] bg-[var(--to-surface)] p-3 font-mono text-[11.5px] leading-[1.6] text-[var(--to-ink-2)]">
      {children}
    </pre>
  );
}

function Section({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-12">
      <h2 className="text-[1.05rem] font-medium text-[var(--to-ink)]">{title}</h2>
      <p className="mt-1 max-w-[36rem] text-sm leading-relaxed text-[var(--to-ink-2)]">{intro}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function AICitationsShowcase() {
  return (
    <div>
      <Section
        title="1 · The demo — no props"
        intro="Omit parts and sources and the card renders its built-in answer. Hover (or tap, or tab to) a chip: the claim it backs lights up and the source preview glides from chip to chip."
      >
        <AICitations />
        <div className="mt-4">
          <Snippet>{SNIPPET_DEMO}</Snippet>
        </div>
      </Section>

      <Section
        title="2 · Your own answer"
        intro="Split the answer into parts. A part with cite ids gets a chip after its last word — labelled with the first source's site, plus a count when several back it. Sources are numbered in the order the answer first cites them, and the pill under the answer lists them all."
      >
        <AICitations parts={PARTS} sources={SOURCES} />
        <div className="mt-4">
          <Snippet>{SNIPPET_OWN}</Snippet>
        </div>
      </Section>

      <Section
        title="3 · From Load-Bearing evidence"
        intro="The app's evidence items already carry ref, title, url, and snippet — everything a source needs. Map ref to id, and a claim's basis refs become its cite list. This is the shape an evidence-backed answer would render in."
      >
        <AICitations
          parts={EVIDENCE_PARTS}
          sources={EVIDENCE.map((e) => ({
            id: e.ref,
            title: e.title,
            url: e.url,
            snippet: e.snippet,
          }))}
        />
        <div className="mt-4">
          <Snippet>{SNIPPET_EVIDENCE}</Snippet>
        </div>
      </Section>

      <Section
        title="Props"
        intro="Two props carry the content; everything else is the usual div passthrough, and the root div is forwarded by ref."
      >
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[9rem_1fr]">
          {[
            ["parts", "AnswerPart[] — { text, cite? }. Demo answer when omitted."],
            ["sources", "CitationSource[] — { id, title, url, site?, snippet? }."],
            ["source.site", "Short chip label (e.g. MDN). Defaults to the URL host."],
            ["source.snippet", "The passage shown in the chip's hover preview."],
            ["part.cite", "Source ids backing this part; empty means plain text."],
            ["className", "Extra classes on the root (max-w-lg by default)."],
          ].map(([name, desc]) => (
            <div key={name} className="contents">
              <dt className="font-mono text-[12.5px] text-[var(--to-ink)]">{name}</dt>
              <dd className="text-[var(--to-ink-2)]">{desc}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </div>
  );
}
