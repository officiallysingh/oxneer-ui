'use client';

import Link from 'next/link';
import type { Component } from '@oxneer/api';
import { Pencil, Trash2 } from 'lucide-react';
import { Button, Sheet, SheetContent, SheetDescription, SheetTitle } from '@oxneer/ui';

import { AttrForm } from '@/components/common/attributes/AttrForm';
import { initialValuesOf } from '@/lib/attributes/form-values';

import { DefinitionOutline } from '../../_components/DefinitionOutline';
import { useComponentActionStates } from '../_hooks/useComponentActionStates';
import { componentHref, isOffered } from '../_lib/component-actions';
import { ComponentTags } from './ComponentSummary';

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
  return (
    <Sheet open={component !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 bg-background p-0 sm:max-w-[640px]"
      >
        {component && <ComponentDetails component={component} onDelete={onDelete} />}
      </SheetContent>
    </Sheet>
  );
}

const NOTHING_CHANGES = () => {};

interface ComponentDetailsProps {
  component: Component;
  onDelete: (component: Component) => void;
}

function ComponentDetails({ component, onDelete }: ComponentDetailsProps) {
  const { ofComponent } = useComponentActionStates();
  const mayEdit = isOffered(ofComponent, 'edit');
  const mayDelete = isOffered(ofComponent, 'delete');

  return (
    <>
      <header className="space-y-1.5 border-b border-border px-5 py-4 pr-12">
        <SheetTitle className="font-display text-lg">{component.name}</SheetTitle>
        <SheetDescription>
          {component.description ?? 'A component without a description.'}
        </SheetDescription>
        {component.tags.length > 0 && <ComponentTags component={component} />}
      </header>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
        <section aria-label="Fields" className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Fields
          </h3>
          <DefinitionOutline definitions={component.properties} />
        </section>
        <section aria-label="As a form" className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            As a form
          </h3>
          <AttrForm
            definitions={component.properties}
            values={initialValuesOf(component.properties)}
            onChange={NOTHING_CHANGES}
            disabled
          />
        </section>
      </div>

      {(mayEdit || mayDelete) && (
        <footer className="flex justify-end gap-2 border-t border-border px-5 py-3">
          {mayDelete && (
            <Button variant="outline" onClick={() => onDelete(component)}>
              <Trash2 />
              Delete
            </Button>
          )}
          {mayEdit && (
            <Button asChild>
              <Link href={componentHref.edit(component.id)}>
                <Pencil />
                Edit
              </Link>
            </Button>
          )}
        </footer>
      )}
    </>
  );
}
