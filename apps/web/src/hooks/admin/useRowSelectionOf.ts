'use client';

import { useState } from 'react';
import type { OnChangeFn, RowSelectionState } from '@tanstack/react-table';

const NO_ROWS: RowSelectionState = {};

/**
 * The rows selected on one page of a list. A selection belongs to the rows it was made on:
 * another page, filter or order (another `pageKey`) starts with none.
 */
export function useRowSelectionOf(pageKey: string) {
  const [made, setMade] = useState({ on: pageKey, rows: NO_ROWS });

  const rowSelection = made.on === pageKey ? made.rows : NO_ROWS;

  const setRowSelection: OnChangeFn<RowSelectionState> = (change) =>
    setMade((before) => {
      const rows = before.on === pageKey ? before.rows : NO_ROWS;
      return { on: pageKey, rows: typeof change === 'function' ? change(rows) : change };
    });

  return { rowSelection, setRowSelection };
}
