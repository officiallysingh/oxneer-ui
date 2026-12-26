'use client';

import type { Component } from '@oxneer/api';

import {
  DefinitionSections,
  TemplateSheet,
  TemplateSheetBody,
  TemplateSheetFooter,
  TemplateSheetHeader,
} from '../../_components/list/TemplateSheet';
import { isOffered } from '../../_lib/actions';
import { useComponentActionStates } from '../_hooks/useComponentActionStates';
import { componentHref } from '../_lib/component-actions';

interface ComponentDetailsSheetProps {
  /** The component to show. Null when the sheet is closed. */
  component: Component | null;
  onClose: () => void;
  onDelete: (component: Component) => void;
}

/** A component, read-only: what it is, its fields, and how they look in a form. */
export function ComponentDetailsSheet({
  component,
  onClose,
  onDelete,
}: ComponentDetailsSheetProps) {
  const { ofComponent } = useComponentActionStates();

  return (
    <TemplateSheet open={component !== null} onClose={onClose}>
      {component && (
        <>
          <TemplateSheetHeader
            name={component.name}
            description={component.description ?? 'A component without a description.'}
            tags={component.tags}
          />
          <TemplateSheetBody>
            <DefinitionSections definitions={component.properties} />
          </TemplateSheetBody>
          <TemplateSheetFooter
            editHref={isOffered(ofComponent, 'edit') ? componentHref.edit(component.id) : undefined}
            onDelete={isOffered(ofComponent, 'delete') ? () => onDelete(component) : undefined}
          />
        </>
      )}
    </TemplateSheet>
  );
}
