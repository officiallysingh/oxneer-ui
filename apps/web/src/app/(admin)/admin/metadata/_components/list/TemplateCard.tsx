'use client';

import type { ReactNode } from 'react';

interface TemplateCardProps {
  name: string;
  description?: string | null;
  /** Opens the read-only view. */
  onOpen: () => void;
  /** The buttons of the row. */
  actions: ReactNode;
  /** What the row's other columns say. */
  children: ReactNode;
}

/** A template on a phone, where the table has no room: the same data and actions as a row. */
export function TemplateCard({ name, description, onOpen, actions, children }: TemplateCardProps) {
  return (
    <article className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3.5">
      <div className="flex items-start gap-1">
        <button
          type="button"
          onClick={onOpen}
          className="min-h-11 min-w-0 flex-1 rounded text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="block break-words font-semibold text-foreground">{name}</span>
          {description && (
            <span className="mt-0.5 block text-[13px] text-muted-foreground">{description}</span>
          )}
        </button>
        {actions}
      </div>
      {children}
    </article>
  );
}
