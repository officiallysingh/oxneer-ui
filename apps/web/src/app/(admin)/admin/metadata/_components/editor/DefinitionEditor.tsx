'use client';

import { useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { FieldErrors } from 'react-hook-form';

import { DefinitionEditorProvider } from '../../_context';
import { modelQueries } from '../../_hooks/modelQueries';
import type { PropertyDraft } from '../../_lib/property-draft';
import { ReadProblem } from './EditorParts';
import { PropertyList } from './PropertyList';

interface DefinitionEditorProps {
  /** Where the form holds the fields: its problems are looked up under this place. */
  path: string;
  drafts: readonly PropertyDraft[];
  onChange: (drafts: PropertyDraft[]) => void;
  /** The errors of the whole form. */
  errors: FieldErrors;
  disabled?: boolean;
  /** Another way to add fields, beside the button that adds one. */
  besideAdd?: ReactNode;
}

/**
 * The fields of a component, a catalogue or a form, in the backend's model: a value, a group of
 * fields, or a list of values or of groups, to any depth.
 */
export function DefinitionEditor({
  path,
  drafts,
  onChange,
  errors,
  disabled = false,
  besideAdd,
}: DefinitionEditorProps) {
  const read = useQuery(modelQueries.dataTypes());
  const dataTypes = read.data;
  const state = useMemo(
    () => ({ errors, disabled, dataTypes: dataTypes ?? [] }),
    [errors, disabled, dataTypes],
  );

  return (
    <DefinitionEditorProvider value={state}>
      {read.isError && (
        <ReadProblem
          message="The types of value could not be read. Until they are, a field’s type cannot be chosen."
          onRetry={() => void read.refetch()}
          isReading={read.isFetching}
        />
      )}
      <PropertyList path={path} drafts={drafts} onChange={onChange} besideAdd={besideAdd} />
    </DefinitionEditorProvider>
  );
}
