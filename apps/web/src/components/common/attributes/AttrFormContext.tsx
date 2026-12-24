'use client';

import { createContext, use, useCallback, useEffect, useRef, type ReactNode } from 'react';
import type { FilePlace } from '@oxneer/api';

import {
  withValueAt,
  type PropertyErrors,
  type PropertyValues,
} from '@/lib/attributes/form-values';

/** What every field of one form shares. */
export interface AttrFormState {
  /** The backend's sentence for each refused property, by the property's path. */
  errors: PropertyErrors;
  /** Where the files of `FILE` properties are kept. Null where the record has no place yet. */
  filePlace: FilePlace | null;
  disabled: boolean;
  /**
   * Changes the value at a path (`company.name`, `brands[1]`) in the values as they are now.
   * A field never writes the values it was rendered with: an answer that comes late (an upload,
   * the lookup of a PIN code) would take back what was typed meanwhile.
   */
  setValueAt: (path: string, value: unknown) => void;
}

const AttrFormContext = createContext<AttrFormState | null>(null);

export function AttrFormProvider({
  value,
  children,
}: {
  value: AttrFormState;
  children: ReactNode;
}) {
  return <AttrFormContext value={value}>{children}</AttrFormContext>;
}

/**
 * The `setValueAt` of a form that keeps its values in `values` and takes them in `onChange`.
 * It changes the values as they are now, also between two renders: two answers that come one
 * after the other (two uploads) each change what the other left.
 */
export function useSetValueAt(
  values: PropertyValues,
  onChange: (values: PropertyValues) => void,
): AttrFormState['setValueAt'] {
  const latest = useRef(values);
  useEffect(() => {
    latest.current = values;
  }, [values]);

  return useCallback(
    (path, value) => {
      latest.current = withValueAt(latest.current, path, value);
      onChange(latest.current);
    },
    [onChange],
  );
}

/** Whether the component is still on the screen, for an answer that may come after it left. */
export function useIsOnScreen(): () => boolean {
  const isOnScreen = useRef(false);
  useEffect(() => {
    isOnScreen.current = true;
    return () => {
      isOnScreen.current = false;
    };
  }, []);
  return useCallback(() => isOnScreen.current, []);
}

/** The newest of a value that changes with every render, for a callback that runs later. */
export function useLatest<T>(value: T): { readonly current: T } {
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  });
  return latest;
}

export function useAttrForm(): AttrFormState {
  const state = use(AttrFormContext);
  if (!state) throw new Error('useAttrForm is used outside of <AttrForm>');
  return state;
}
