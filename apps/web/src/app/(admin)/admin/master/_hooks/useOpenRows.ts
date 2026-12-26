'use client';

import { useState } from 'react';

/** Which rows of a list are opened onto what lies under them, by id. */
export function useOpenRows() {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());

  return {
    isOpen: (id: string) => open.has(id),
    toggle: (id: string) =>
      setOpen((before) => {
        const next = new Set(before);
        if (!next.delete(id)) next.add(id);
        return next;
      }),
    /** Opens a row, for what was just put under it to show. */
    open: (id: string) => setOpen((before) => new Set(before).add(id)),
  };
}

export type OpenRows = ReturnType<typeof useOpenRows>;
