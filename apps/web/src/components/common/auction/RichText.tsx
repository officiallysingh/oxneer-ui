'use client';

import { createElement, useMemo, type ReactNode } from 'react';
import { cn } from '@oxneer/ui';

import { readRichText, type RichElement, type RichNode, type RichTag } from './rich-text';

const LOOK: Record<RichTag, string> = {
  p: '',
  div: '',
  h3: 'font-display text-base font-semibold',
  h4: 'text-sm font-semibold',
  strong: 'font-semibold',
  em: 'italic',
  u: 'underline',
  s: 'line-through',
  code: 'rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]',
  pre: 'overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs',
  blockquote: 'border-l-2 border-border pl-3 text-muted-foreground',
  ul: 'list-disc space-y-1 pl-5',
  ol: 'list-decimal space-y-1 pl-5',
  li: '',
  br: '',
  hr: 'border-border',
  a: 'text-primary underline underline-offset-2 hover:no-underline',
};

function shown(node: RichNode, key: number): ReactNode {
  return typeof node === 'string' ? node : <Shown key={key} element={node} />;
}

function Shown({ element }: { element: RichElement }) {
  const { tag, href, children } = element;
  const className = LOOK[tag] || undefined;

  if (tag === 'a') {
    return (
      // It leaves the auction, so it opens beside it, and learns nothing of this page.
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {children.map(shown)}
      </a>
    );
  }
  // A line break and a rule have nothing inside, and get nothing.
  return createElement(tag, { className }, ...children.map(shown));
}

/** Text written without the editor is a paragraph of its own, with its line breaks. */
function atTheTop(node: RichNode, key: number): ReactNode {
  if (typeof node !== 'string') return <Shown key={key} element={node} />;
  if (node.trim() === '') return null;
  return (
    <p key={key} className="whitespace-pre-line">
      {node}
    </p>
  );
}

interface RichTextProps {
  /** The text as the editor wrote it. It is read, never put into the page as it is. */
  html: string | null | undefined;
  className?: string;
}

/** Text an auctioneer wrote with the editor, shown with the page's own look. */
export function RichText({ html, className }: RichTextProps) {
  const nodes = useMemo(() => readRichText(html), [html]);

  return (
    <div
      data-slot="rich-text"
      className={cn('space-y-3 text-sm leading-relaxed text-foreground wrap-break-word', className)}
    >
      {nodes.map(atTheTop)}
    </div>
  );
}
