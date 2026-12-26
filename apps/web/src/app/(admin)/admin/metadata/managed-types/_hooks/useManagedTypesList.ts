'use client';

import type { ManagedType, ManagedTypeKind } from '@oxneer/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { usePagedRows, useSearchedPage, type PagedList } from '../../_hooks/usePagedSearch';
import { managedTypesQuery } from '../_lib/managed-types-list';
import { managedTypeQueries, readManagedTypesAgain } from './managedTypeQueries';

/** The managed types of one kind, a page at a time, searched by the words of their name, description and tags. */
export function useManagedTypesList(kind: ManagedTypeKind): PagedList<ManagedType> {
  const queryClient = useQueryClient();
  const at = useSearchedPage();
  const read = useQuery(
    managedTypeQueries.list(managedTypesQuery(kind, at.searched, at.pageIndex)),
  );
  return usePagedRows(read, at, () => void readManagedTypesAgain(queryClient));
}
