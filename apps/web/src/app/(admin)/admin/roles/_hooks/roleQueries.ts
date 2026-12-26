/** What the Roles screen reads from the backend. Every key starts with `roles`. */
import { getRole, listRoles } from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { POLL } from '@/lib/polling';

export const roleQueries = {
  /** Everything read about roles: what a change of a role invalidates. */
  all: ['roles'] as const,
  /** Every role with its permissions. Read again every 30 seconds: other administrators change it. */
  list: () =>
    queryOptions({
      queryKey: ['roles', 'list'] as const,
      queryFn: () => listRoles(api),
      refetchInterval: POLL.adminList,
    }),
  /** One role with the version it was read at. */
  detail: (id: string) =>
    queryOptions({
      queryKey: ['roles', 'detail', id] as const,
      queryFn: () => getRole(api, id),
    }),
};
