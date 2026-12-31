"use client";

/**
 * How `AIAttachment` is used, shown rather than described.
 *
 * Four live cards: the self-playing demo, a controlled upload driven by a
 * miniature uploader (ring fills, pages read one by one, answer lands with
 * page citations you can hover to light their pages), the error state, and
 * the shape the thread itself uses — a finished file, pages optional.
 */

import { useEffect, useState } from "react";
import AIAttachment, {
  type AnswerPart,
  type AttachmentStatus,
} from "@/components/ai-attachment";

const SNIPPET_DEMO = `import AIAttachment from "@/components/ai-attachment";

// No props: uploads, then reads the demo PDF page by page.
<AIAttachment />`;

const SNIPPET_CONTROLLED = `// Your uploader and parser own the state; the card only draws it.
<AIAttachment
  file={{ name: "field-notes.pdf", size: 3_100_000, pages: 6 }}
  prompt="Summarize the site visit."
  status={status}              // "uploading" | "reading" | "done" | "error"
  uploaded={share}             // 0–1 while uploading; the ring eases to it
  pagesRead={read}             // pages complete while reading
  answer={done ? [...parts, { page: 2 }, ...] : undefined}
  duration={done ? 4.2 : undefined}   // seconds, shown on the band
/>`;

const SNIPPET_ERROR = `// Failure keeps the reading band, in red, with the reason.
<AIAttachment
  file={{ name: "scan.pdf", size: 900_000, pages: 4 }}
  status="error"
  pagesRead={1}
  error="Couldn't read scan.pdf — the file appears to be empty."
/>`;

const SNIPPET_THREAD = `// How the thread renders a sent file today: already read, so just
// the finished chip; pages only when the file reported a count.
<AIAttachment
  file={{ name: file.name, size: file.size, pages: file.pages ?? undefined }}
  status="done"
/>`;

const ANSWER: AnswerPart[] = [
  "The site visit found the north gate to be the only access point still open",
  { page: 2 },
  ". Two pallets of cladding arrived damaged and were refused",
  { page: 5 },
  ", so the facade work slips by about a week.",
];

/**
 * A miniature upload pipeline: fills the share, reads the pages, settles.
 * Exactly the signals a real uploader plus parser would emit.
 */
function ControlledUpload() {
  const [status, setStatus] = useState<AttachmentStatus>("uploading");
  const [uploaded, setUploaded] = useState(0);
  const [read, setRead] = useState(0);
  const pages = 6;

  useEffect(() => {
    if (status !== "uploading") return;
    const t = setTimeout(() => {
      setUploaded((u) => {
        const next = Math.min(1, u + 0.07);
        if (next >= 1) setStatus("reading");
        return next;
      });
    }, 90);
    return () => clearTimeout(t);
  }, [status, uploaded]);

  useEffect(() => {
    if (status !== "reading") return;
    if (read >= pages) {
      setStatus("done");
      return;
    }
    const t = setTimeout(() => setRead((r) => r + 1), 340);
    return () => clearTimeout(t);
  }, [status, read, pages]);

  const restart = () => {
    setUploaded(0);
    setRead(0);
    setStatus("uploading");
  };
  const done = status === "done";

  return (
    <div>
      <AIAttachment
        file={{ name: "field-notes.pdf", size: 3_100_000, pages }}
        prompt="Summarize the site visit."
        status={status}
        uploaded={uploaded}
        pagesRead={read}
        answer={done ? ANSWER : undefined}
        duration={done ? 4.2 : undefined}
      />
      <button
        type="button"
        onClick={restart}
        className="mt-4 rounded-full border border-[var(--to-border)] bg-[var(--to-surface)] px-3 py-1 text-xs font-medium text-[var(--to-ink-2)] shadow-sm transition-colors hover:bg-[var(--to-surface-2)] hover:text-[var(--to-ink)]"
      >
        Run it again
      </button>
    </div>
  );
}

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

export function AIAttachmentShowcase() {
  return (
    <div>
      <Section
        title="1 · The demo — no props"
        intro="Leave status out and the card uploads itself, then reads a twelve-page PDF one page at a time. When it settles, the answer arrives with page citations — hover one and its page lights up in the strip."
      >
        <AIAttachment />
        <div className="mt-4">
          <Snippet>{SNIPPET_DEMO}</Snippet>
        </div>
      </Section>

      <Section
        title="2 · Controlled — your upload drives it"
        intro="Pass status and the card draws your pipeline: uploaded (0–1) fills the ring on the file chip, pagesRead walks the strip, and when the phase settles on done the answer, its page citations, and the duration appear."
      >
        <ControlledUpload />
        <div className="mt-4">
          <Snippet>{SNIPPET_CONTROLLED}</Snippet>
        </div>
      </Section>

      <Section
        title="3 · The error state"
        intro="A failed read keeps its band in red with the reason, and the strip shows how far it got. The chip still tells the truth about the file; nothing pretends it was read."
      >
        <AIAttachment
          file={{ name: "scan.pdf", size: 900_000, pages: 4 }}
          prompt="What does this say?"
          status="error"
          pagesRead={1}
          error="Couldn't read scan.pdf — the file appears to be empty."
        />
        <div className="mt-4">
          <Snippet>{SNIPPET_ERROR}</Snippet>
        </div>
      </Section>

      <Section
        title="4 · Already in the thread"
        intro="This is the component the chat already uses for sent files — rendered done, since by the time a file sits in the thread its upload and reading are history. In this repo pages is optional: leave it out and the strip and page labels simply do not appear."
      >
        <AIAttachment file={{ name: "notes.md", size: 48_000 }} status="done" />
        <div className="mt-4">
          <Snippet>{SNIPPET_THREAD}</Snippet>
        </div>
      </Section>

      <Section
        title="Props"
        intro="The content props, and the ones that hand the card's state to your pipeline. Omit status and the demo drives."
      >
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[9rem_1fr]">
          {[
            ["file", "AttachedFile { name, size (bytes), pages? }."],
            ["prompt", "The user's bubble under the file chip."],
            ["answer", "AnswerPart[] — strings and { page } citations; shown when done."],
            ["status", '"uploading" | "reading" | "done" | "error" — pass it to take control.'],
            ["uploaded", "Share uploaded, 0–1; the chip ring eases to it."],
            ["pagesRead", "Pages complete while reading."],
            ["duration", "Seconds the reading took, shown once done."],
            ["error", "Why it failed, shown on the band when status is error."],
            ["uploadMs / pageMs", "Demo only: upload length and ms per page."],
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
