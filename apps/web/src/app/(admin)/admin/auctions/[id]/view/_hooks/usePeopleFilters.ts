'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  EMPTY_FILTERS,
  addressNames,
  changeFilters,
  filtersIntoSearchParams,
  parseFilters,
  type PeopleFilters,
} from '../_lib/people-filters';
import { useAddressQuery } from './useAddressQuery';

/**
 * The filters of the participants list. They begin as the address names them and are written
 * back into it, beside the open tab: a filtered list (the review queue, one step's submissions)
 * can be linked to and survives a reload.
 *
 * They are held here and not read from the address on every change: the address follows a moment
 * later, and a second change made meanwhile would be worked out from the old one and lose the first.
 */
export function usePeopleFilters() {
  const { searchParams, writeQuery } = useAddressQuery();
  const address = searchParams.toString();
  const [filters, setFilters] = useState<PeopleFilters>(() =>
    parseFilters(new URLSearchParams(address)),
  );

  useEffect(() => {
    const current = new URLSearchParams(address);
    if (addressNames(current, filters)) return;
    writeQuery(filtersIntoSearchParams(filters, current));
  }, [filters, address, writeQuery]);

  const updateFilters = useCallback(
    (patch: Partial<PeopleFilters>) => setFilters((before) => changeFilters(before, patch)),
    [],
  );
  const resetFilters = useCallback(() => setFilters(EMPTY_FILTERS), []);

  return { filters, setFilters, updateFilters, resetFilters };
}
