"use client";

import type { ComponentProps } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Chat replies as Markdown: paragraphs, lists, emphasis, code, links and
 * tables. Raw HTML in the source is not rendered (react-markdown's default),
 * and react-markdown's URL filter drops `javascript:` and similar links.
 *
 * Styled here rather than with the typography plugin, so the spacing stays on
 * the 8px grid and the colours come from the app's tokens.
 */
export function Markdown({ children, className = "" }: { children: string; className?: string }) {
  return (
    <div className={`lb-markdown max-w-[720px] text-[0.9375rem] leading-[1.6] text-foreground ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: (props) => <p className="my-[0.5rem] first:mt-0 last:mb-0" {...props} />,
          ul: (props) => <ul className="my-[0.5rem] list-disc space-y-[0.25rem] pl-[1.5rem]" {...props} />,
          ol: (props) => <ol className="my-[0.5rem] list-decimal space-y-[0.25rem] pl-[1.5rem]" {...props} />,
          li: (props) => <li className="pl-[0.25rem]" {...props} />,
          h1: (props) => <h3 className="mt-[1rem] mb-[0.5rem] text-[1.0625rem] font-semibold first:mt-0" {...props} />,
          h2: (props) => <h3 className="mt-[1rem] mb-[0.5rem] text-[1.0625rem] font-semibold first:mt-0" {...props} />,
          h3: (props) => <h4 className="mt-[1rem] mb-[0.5rem] font-semibold first:mt-0" {...props} />,
          h4: (props) => <h4 className="mt-[1rem] mb-[0.5rem] font-semibold first:mt-0" {...props} />,
          strong: (props) => <strong className="font-semibold" {...props} />,
          a: ({ href, ...props }: ComponentProps<"a">) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer noopener"
              className="text-foreground underline decoration-[var(--to-border-strong)] underline-offset-2 hover:decoration-foreground"
              {...props}
            />
          ),
          blockquote: (props) => (
            <blockquote className="my-[0.5rem] border-l-2 border-[var(--to-border)] pl-[1rem] text-ink-2" {...props} />
          ),
          code: ({ className, ...props }: ComponentProps<"code">) =>
            className ? (
              <code className="font-mono text-[0.8125rem]" {...props} />
            ) : (
              <code
                className="rounded-[0.25rem] bg-[var(--to-surface-2)] px-[0.25rem] py-[0.0625rem] font-mono text-[0.8125rem]"
                {...props}
              />
            ),
          pre: (props) => (
            <pre
              className="my-[0.5rem] overflow-x-auto rounded-[var(--to-radius-sm)] bg-[var(--to-surface-2)] p-[0.75rem] text-[0.8125rem] leading-[1.5]"
              {...props}
            />
          ),
          table: (props) => (
            <div className="my-[0.5rem] overflow-x-auto">
              <table className="w-full border-collapse text-[0.875rem]" {...props} />
            </div>
          ),
          th: (props) => (
            <th className="border-b border-[var(--to-border)] px-[0.5rem] py-[0.375rem] text-left font-semibold" {...props} />
          ),
          td: (props) => <td className="border-b border-[var(--to-border)] px-[0.5rem] py-[0.375rem]" {...props} />,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
