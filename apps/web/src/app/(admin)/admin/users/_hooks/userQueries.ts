/** What the Users screens read from the backend. Every key starts with `users`. */
import { getUser, listUsers, type UserQuery } from '@oxneer/api';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { POLL } from '@/lib/polling';

export const userQueries = {
  /** Everything read about users: what a change of a user invalidates. */
  all: ['users'] as const,
  /**
   * One page of the list. It is read again every 30 seconds, because other administrators
   * change it; while another page or filter loads, the rows before stay on the screen.
   */
  list: (query: UserQuery) =>
    queryOptions({
      queryKey: ['users', 'list', query] as const,
      queryFn: () => listUsers(api, query),
      placeholderData: keepPreviousData,
      refetchInterval: POLL.adminList,
    }),
  /** How many users the filters match. The backend counts; one user is asked for, not shown. */
  count: (filters: UserQuery) =>
    queryOptions({
      queryKey: ['users', 'count', filters] as const,
      queryFn: async () => {
        const page = await listUsers(api, { ...filters, page: 0, size: 1 });
        return page.page.totalRecords;
      },
      refetchInterval: POLL.adminList,
    }),
  /** One user with the version it was read at. */
  detail: (id: string) =>
    queryOptions({
      queryKey: ['users', 'detail', id] as const,
      queryFn: () => getUser(api, id),
    }),
};
