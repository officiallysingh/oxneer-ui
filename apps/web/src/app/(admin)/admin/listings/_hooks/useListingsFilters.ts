'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import {
  EMPTY_LISTINGS_FILTERS,
  listingsFiltersToSearchParams,
  parseListingsFilters,
  type ListingsFilters,
} from '../_lib/listings-filters';

/**
 * The filters of the listings list. They begin from the address and are written back to it, so
 * a filtered list can be reloaded and sent as a link. Each applies at once.
 */
export function useListingsFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState<ListingsFilters>(() => parseListingsFilters(searchParams));

  useEffect(() => {
    const written = listingsFiltersToSearchParams(filters).toString();
    router.replace(written ? `${pathname}?${written}` : pathname, { scroll: false });
  }, [filters, pathname, router]);

  const updateFilters = useCallback(
    (patch: Partial<ListingsFilters>) => setFilters((before) => ({ ...before, ...patch })),
    [],
  );
  const resetFilters = useCallback(() => setFilters(EMPTY_LISTINGS_FILTERS), []);

  return { filters, updateFilters, resetFilters };
}
