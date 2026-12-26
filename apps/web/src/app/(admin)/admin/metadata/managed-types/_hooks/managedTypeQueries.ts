/** What the screens of managed types read from the backend. Every key starts with `managed-types`. */
import {
  getDefinitionRevision,
  getManagedType,
  listManagedTypeRevisions,
  listManagedTypes,
  listManagedTypeSummaries,
  type ManagedTypeKind,
  type ManagedTypeQuery,
} from '@oxneer/api';
import { keepPreviousData, queryOptions, type QueryClient } from '@tanstack/react-query';

import { readAgain } from '@/app/(admin)/admin/master/_hooks/readAgain';
import { api } from '@/lib/api';
import { POLL } from '@/lib/polling';

export const managedTypeQueries = {
  /** Everything read about managed types: what a change of one invalidates. */
  all: ['managed-types'] as const,
  /** One page of one kind. Read again every 30 seconds: other administrators change the types. */
  list: (query: ManagedTypeQuery) =>
    queryOptions({
      queryKey: ['managed-types', 'list', query] as const,
      queryFn: () => listManagedTypes(api, query),
      placeholderData: keepPreviousData,
      refetchInterval: POLL.adminList,
    }),
  /** The types of one kind to choose from, whole: each with its latest revision, none deleted. */
  summaries: (kind: ManagedTypeKind) =>
    queryOptions({
      queryKey: ['managed-types', 'summaries', kind] as const,
      queryFn: () => listManagedTypeSummaries(api, { type: kind }),
    }),
  /** One type with its version and the fields of its latest revision. */
  detail: (id: string) =>
    queryOptions({
      queryKey: ['managed-types', 'detail', id] as const,
      queryFn: () => getManagedType(api, id),
    }),
  /** The revisions of one type, oldest first, each with its note and what it changed. */
  revisions: (id: string) =>
    queryOptions({
      queryKey: ['managed-types', 'revisions', id] as const,
      queryFn: () => listManagedTypeRevisions(api, id),
    }),
  /** The fields of one revision. A label of it can change in place, so it is read again like the rest. */
  revision: (id: string, revision: number) =>
    queryOptions({
      queryKey: ['managed-types', 'revision', id, revision] as const,
      queryFn: () => getDefinitionRevision(api, id, revision),
    }),
};

/** Reads everything about managed types again, after a change or when the person asks for it. */
export function readManagedTypesAgain(queryClient: QueryClient): Promise<void> {
  return readAgain(queryClient, managedTypeQueries.all);
}
