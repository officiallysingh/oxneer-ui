/** What the screens of components read from the backend. Every key starts with `components`. */
import { getComponent, listComponents, type ComponentQuery } from '@oxneer/api';
import { keepPreviousData, queryOptions, type QueryClient } from '@tanstack/react-query';

import { readAgain } from '@/app/(admin)/admin/master/_hooks/readAgain';
import { api } from '@/lib/api';
import { POLL } from '@/lib/polling';

export const componentQueries = {
  /** Everything read about components: what a change of one invalidates. */
  all: ['components'] as const,
  /** One page. Read again every 30 seconds: other administrators change components. */
  list: (query: ComponentQuery) =>
    queryOptions({
      queryKey: ['components', 'list', query] as const,
      queryFn: () => listComponents(api, query),
      placeholderData: keepPreviousData,
      refetchInterval: POLL.adminList,
    }),
  /** One component with its version, for its form. */
  detail: (id: string) =>
    queryOptions({
      queryKey: ['components', 'detail', id] as const,
      queryFn: () => getComponent(api, id),
    }),
};

/** Reads everything about components again, after a change or when the person asks for it. */
export function readComponentsAgain(queryClient: QueryClient): Promise<void> {
  return readAgain(queryClient, componentQueries.all);
}
