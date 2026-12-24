'use client';

import { createContext, use, type ReactNode } from 'react';
import type { FilePlace } from '@oxneer/api';

/** What every value of one record shares while it is shown. */
export interface AttrValuesState {
  /** Where the files of `FILE` properties are read from. Null where the screen has no such place. */
  filePlace: FilePlace | null;
}

const AttrValuesContext = createContext<AttrValuesState | null>(null);

export function AttrValuesProvider({
  value,
  children,
}: {
  value: AttrValuesState;
  children: ReactNode;
}) {
  return <AttrValuesContext value={value}>{children}</AttrValuesContext>;
}

export function useAttrValues(): AttrValuesState {
  const state = use(AttrValuesContext);
  if (!state) throw new Error('useAttrValues is used outside of <AttrValues>');
  return state;
}
