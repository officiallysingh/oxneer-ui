'use client';

import Link from 'next/link';
import type { Component } from '@oxneer/api';
import { Pencil, Trash2 } from 'lucide-react';
import { Button, cn } from '@oxneer/ui';

import Tip from '@/components/common/admin/Tip';

import { useComponentActionStates } from '../_hooks/useComponentActionStates';
import { componentHref, isOffered } from '../_lib/component-actions';

export interface ComponentRowHandlers {
  /** Opens the read-only view. */
  onOpen: (component: Component) => void;
  onDelete: (component: Component) => void;
}

/** 44 px on a phone, 36 px with a pointer. */
const ICON_BUTTON = 'h-11 w-11 shrink-0 text-muted-foreground md:h-9 md:w-9';

interface ComponentRowActionsProps {
  component: Component;
  handlers: ComponentRowHandlers;
}

/** The buttons at the end of a row and of a card. A reader gets none: the row opens the view. */
export function ComponentRowActions({ component, handlers }: ComponentRowActionsProps) {
  const { ofComponent } = useComponentActionStates();

  return (
    // A press on a button is not a press on the row, which opens the view.
    <div className="flex justify-end gap-0.5" onClick={(event) => event.stopPropagation()}>
      {isOffered(ofComponent, 'edit') && (
        <Tip label="Edit">
          <Button asChild variant="ghost" size="icon" className={ICON_BUTTON}>
            <Link href={componentHref.edit(component.id)} aria-label={`Edit ${component.name}`}>
              <Pencil />
            </Link>
          </Button>
        </Tip>
      )}
      {isOffered(ofComponent, 'delete') && (
        <Tip label="Delete">
          <Button
            variant="ghost"
            size="icon"
            className={cn(ICON_BUTTON, 'hover:text-destructive')}
            aria-label={`Delete ${component.name}`}
            onClick={() => handlers.onDelete(component)}
          >
            <Trash2 />
          </Button>
        </Tip>
      )}
    </div>
  );
}
