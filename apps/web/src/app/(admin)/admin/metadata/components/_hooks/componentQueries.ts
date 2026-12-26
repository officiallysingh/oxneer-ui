/** What the screens of components read from the backend. Every key starts with `components`. */
import { getComponent, listComponents, type ComponentQuery } from '@oxneer/api';
import { keepPreviousData, queryOptions, type QueryClient } from '@tanstack/react-query';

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

/**
 * Reads everything about components again. What is being read at that moment is dropped first:
 * an invalidation alone lets a list's first read run on, and one begun before the change would
 * put the rows of before it on the screen.
 */
export async function readComponentsAgain(queryClient: QueryClient): Promise<void> {
  await queryClient.cancelQueries({ queryKey: componentQueries.all });
  await queryClient.invalidateQueries({ queryKey: componentQueries.all });
}
