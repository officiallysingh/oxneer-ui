/** What the screens read about permissions. Every key starts with `permissions`. */
import { listPermissions } from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { POLL } from '@/lib/polling';

export const permissionQueries = {
  /** Everything read about permissions: what a change of one invalidates. */
  all: ['permissions'] as const,
  /** Every permission of the platform. Another administrator may reword one. */
  list: () =>
    queryOptions({
      queryKey: ['permissions', 'list'] as const,
      queryFn: () => listPermissions(api),
      refetchInterval: POLL.adminList,
    }),
};
