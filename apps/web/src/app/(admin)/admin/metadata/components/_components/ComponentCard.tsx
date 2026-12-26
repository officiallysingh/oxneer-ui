'use client';

import type { Component } from '@oxneer/api';

import { ComponentRowActions, type ComponentRowHandlers } from './ComponentRowActions';
import { ComponentTags, FieldsSummary } from './ComponentSummary';

interface ComponentCardProps {
  component: Component;
  handlers: ComponentRowHandlers;
}

/** A component on a phone, where the table has no room: the same data and actions as a row. */
export function ComponentCard({ component, handlers }: ComponentCardProps) {
  return (
    <article className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3.5">
      <div className="flex items-start gap-1">
        <button
          type="button"
          onClick={() => handlers.onOpen(component)}
          className="min-h-11 min-w-0 flex-1 rounded text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="block break-words font-semibold text-foreground">{component.name}</span>
          {component.description && (
            <span className="mt-0.5 block text-[13px] text-muted-foreground">
              {component.description}
            </span>
          )}
        </button>
        <ComponentRowActions component={component} handlers={handlers} />
      </div>
      <FieldsSummary component={component} />
      {component.tags.length > 0 && <ComponentTags component={component} />}
    </article>
  );
}
