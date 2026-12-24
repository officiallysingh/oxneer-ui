'use client';

import { useState } from 'react';

/**
 * The page a list is turned to. A page number belongs to the list it was turned in: other
 * filters, another order or another page size (another `listKey`) begin at the first page.
 */
export function usePageOf(listKey: string) {
  const [turnedTo, setTurnedTo] = useState({ list: listKey, pageIndex: 0 });

  const pageIndex = turnedTo.list === listKey ? turnedTo.pageIndex : 0;
  const setPageIndex = (next: number) => setTurnedTo({ list: listKey, pageIndex: next });

  return {
    pageIndex,
    setPageIndex,
    /** Names the rows on the screen: this page of this list. */
    pageKey: `${listKey}/${pageIndex}`,
  };
}
