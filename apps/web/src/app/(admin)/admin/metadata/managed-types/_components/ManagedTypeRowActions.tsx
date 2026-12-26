'use client';

import type { ManagedType } from '@oxneer/api';

import { TemplateRowActions } from '../../_components/list/TemplateRowActions';
import { isOffered } from '../../_lib/actions';
import { useManagedTypeActionStates } from '../_hooks/useManagedTypeActionStates';
import { managedTypeHref } from '../_lib/kinds';

export interface ManagedTypeRowHandlers {
  /** Opens the read-only view. */
  onOpen: (type: ManagedType) => void;
  onDelete: (type: ManagedType) => void;
}

interface ManagedTypeRowActionsProps {
  type: ManagedType;
  handlers: ManagedTypeRowHandlers;
}

/** The buttons of a type's row and card, by what the viewer may do. */
export function ManagedTypeRowActions({ type, handlers }: ManagedTypeRowActionsProps) {
  const { ofType } = useManagedTypeActionStates();
  const href = managedTypeHref(type.type);

  return (
    <TemplateRowActions
      name={type.name}
      editHref={isOffered(ofType, 'edit') ? href.edit(type.id) : undefined}
      duplicateHref={isOffered(ofType, 'duplicate') ? href.duplicate(type.id) : undefined}
      onDelete={isOffered(ofType, 'delete') ? () => handlers.onDelete(type) : undefined}
    />
  );
}
