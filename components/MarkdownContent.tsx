'use client';

import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';

function CodeBlock({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const codeText = String(children ?? '').replace(/\n$/, '');
  const langMatch = /language-([\w-]+)/.exec(className || '');
  const isInline = !className && !codeText.includes('\n');

  if (isInline) {
    return (
      <code className="px-1.5 py-0.5 rounded-sm bg-light-surface-container dark:bg-dark-surface-container font-mono text-[12px] text-light-on-surface dark:text-dark-on-surface">
        {children}
      </code>
    );
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unsupported
    }
  };

  return (
    <div className="my-2 rounded-md overflow-hidden border border-light-outline-variant/80 dark:border-dark-outline-variant/80 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low">
        <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {langMatch?.[1] || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-[11px] font-label text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto font-mono text-[12px] leading-relaxed text-light-on-surface dark:text-dark-on-surface">
        <code>{codeText}</code>
      </pre>
    </div>
  );
}

export function MarkdownContent({ content }: { content: string }) {
  return (
    <div className="text-[14px] md:text-[13px] leading-[1.55] text-pretty break-words space-y-2 [&>p]:m-0 [&>ul]:list-disc [&>ul]:pl-5 [&>ul]:space-y-1 [&>ol]:list-decimal [&>ol]:pl-5 [&>ol]:space-y-1 [&>h1]:text-[16px] [&>h1]:font-semibold [&>h2]:text-[15px] [&>h2]:font-semibold [&>h3]:text-[14px] [&>h3]:font-semibold [&>blockquote]:pl-3 [&>blockquote]:italic [&>blockquote]:text-light-on-surface-variant dark:[&>blockquote]:text-dark-on-surface-variant [&_a]:text-light-primary dark:[&_a]:text-dark-primary [&_a]:underline [&_table]:w-full [&_table]:text-left [&_table]:border-collapse [&_th]:border [&_th]:border-light-outline-variant [&_th]:dark:border-dark-outline-variant [&_th]:px-2 [&_th]:py-1 [&_td]:border [&_td]:border-light-outline-variant [&_td]:dark:border-dark-outline-variant [&_td]:px-2 [&_td]:py-1">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code: ({ className, children }) => (
            <CodeBlock className={className}>{children}</CodeBlock>
          ),
          a: ({ href, children }) => {
            const safeHref =
              typeof href === 'string' &&
              (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('/'))
                ? href
                : '#';
            return (
              <a href={safeHref} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
