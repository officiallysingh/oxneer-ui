'use client';

import { createContext, use, type ReactNode } from 'react';
import type { DataTypeName, Named } from '@oxneer/api';
import { get, type FieldErrors } from 'react-hook-form';

interface DefinitionEditorState {
  /** The errors of the form the editor is part of. A field finds its own by its place. */
  errors: FieldErrors;
  /** Every data type with the platform's words for it. Empty while they are read. */
  dataTypes: readonly Named<DataTypeName>[];
  disabled: boolean;
}

const DefinitionEditorContext = createContext<DefinitionEditorState | null>(null);

interface DefinitionEditorProviderProps {
  value: DefinitionEditorState;
  children: ReactNode;
}

export function DefinitionEditorProvider({ value, children }: DefinitionEditorProviderProps) {
  return <DefinitionEditorContext value={value}>{children}</DefinitionEditorContext>;
}

export function useDefinitionEditor(): DefinitionEditorState {
  const state = use(DefinitionEditorContext);
  if (!state) throw new Error('useDefinitionEditor is used outside a DefinitionEditorProvider');
  return state;
}

/** What is wrong at a place of the form (`properties.0.name`), if anything. */
export function useErrorAt(path: string): string | undefined {
  const { errors } = useDefinitionEditor();
  const error: unknown = get(errors, path);
  const message = (error as { message?: unknown } | undefined)?.message;
  return typeof message === 'string' ? message : undefined;
}

/** Whether something is wrong at the place or anywhere under it. */
export function useHasErrorWithin(path: string): boolean {
  const { errors } = useDefinitionEditor();
  return get(errors, path) !== undefined;
}
