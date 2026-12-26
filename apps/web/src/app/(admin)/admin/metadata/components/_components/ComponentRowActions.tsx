'use client';

import type { Component } from '@oxneer/api';

import { TemplateRowActions } from '../../_components/list/TemplateRowActions';
import { isOffered } from '../../_lib/actions';
import { useComponentActionStates } from '../_hooks/useComponentActionStates';
import { componentHref } from '../_lib/component-actions';

export interface ComponentRowHandlers {
  /** Opens the read-only view. */
  onOpen: (component: Component) => void;
  onDelete: (component: Component) => void;
}

interface ComponentRowActionsProps {
  component: Component;
  handlers: ComponentRowHandlers;
}

/** The buttons of a component's row and card, by what the viewer may do. */
export function ComponentRowActions({ component, handlers }: ComponentRowActionsProps) {
  const { ofComponent } = useComponentActionStates();

  return (
    <TemplateRowActions
      name={component.name}
      editHref={isOffered(ofComponent, 'edit') ? componentHref.edit(component.id) : undefined}
      onDelete={isOffered(ofComponent, 'delete') ? () => handlers.onDelete(component) : undefined}
    />
  );
}
