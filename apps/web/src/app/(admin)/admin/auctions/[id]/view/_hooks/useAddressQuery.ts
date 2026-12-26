'use client';

import { useCallback } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

/**
 * The query of the view's address, and one way to change it: in place, so that "back" leaves
 * the view and the page stays where it is scrolled. The view keeps its open tab, its filters,
 * the open participant and the invite form there.
 */
export function useAddressQuery() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const writeQuery = useCallback(
    (params: URLSearchParams) => {
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router],
  );

  /** Rewrites the query: `change` is given a copy of it to alter. */
  const changeQuery = useCallback(
    (change: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(searchParams.toString());
      change(params);
      writeQuery(params);
    },
    [searchParams, writeQuery],
  );

  return { searchParams, changeQuery, writeQuery };
}
