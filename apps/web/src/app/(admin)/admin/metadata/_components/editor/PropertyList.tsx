'use client';

import type { ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { Button, cn } from '@oxneer/ui';

import { fieldIdOf, useDefinitionEditor, useErrorAt } from '../../_context';
import { movedBy, removedAt, replacedAt } from '../../_lib/list-edits';
import { emptyProperty, type PropertyDraft } from '../../_lib/property-draft';
import { EditorError } from './EditorParts';
import { PropertyCard } from './PropertyCard';

interface PropertyListProps {
  /** Where the fields are held: `properties`, or `properties.2.properties` for those of a group. */
  path: string;
  drafts: readonly PropertyDraft[];
  onChange: (drafts: PropertyDraft[]) => void;
  /** The fields of a group, drawn inside the group's own card. */
  nested?: boolean;
  /** Another way to add fields, beside the button that adds one. */
  besideAdd?: ReactNode;
}

/** Fields in their order, each a card, and the button that adds one. */
export function PropertyList({
  path,
  drafts,
  onChange,
  nested = false,
  besideAdd,
}: PropertyListProps) {
  const { disabled } = useDefinitionEditor();
  const problem = useErrorAt(path);

  return (
    <div
      id={fieldIdOf(path)}
      className={cn('space-y-2.5', nested && 'border-l-2 border-border pl-3 sm:pl-4')}
    >
      {nested && (
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Fields of the group
        </h4>
      )}
      {drafts.length > 0 && (
        <ol className="space-y-2.5">
          {drafts.map((draft, index) => (
            <PropertyCard
              key={draft.key}
              path={`${path}.${index}`}
              draft={draft}
              position={index + 1}
              count={drafts.length}
              onChange={(changed) => onChange(replacedAt(drafts, index, changed))}
              onRemove={() => onChange(removedAt(drafts, index))}
              onMove={(by) => onChange(movedBy(drafts, index, by))}
            />
          ))}
        </ol>
      )}
      <EditorError message={problem} />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size={nested ? 'sm' : 'default'}
          disabled={disabled}
          onClick={() => onChange([...drafts, emptyProperty()])}
        >
          <Plus />
          {nested ? 'Add field to the group' : 'Add field'}
        </Button>
        {besideAdd}
      </div>
    </div>
  );
}
