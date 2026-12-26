/**
 * What the screens read about categories: the Categories screens, and every filter and picker
 * that offers them. Every key starts with `categories`.
 */
import { listCategories, listSubCategories } from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { POLL } from '@/lib/polling';

export const categoryQueries = {
  /** Everything read about categories: what a change of one invalidates. */
  all: ['categories'] as const,
  /** Every category. Read again every 30 seconds: other administrators change them. */
  list: () =>
    queryOptions({
      queryKey: ['categories', 'list'] as const,
      queryFn: () => listCategories(api),
      refetchInterval: POLL.adminList,
    }),
  /** Every sub-category, each with its category. */
  subCategories: () =>
    queryOptions({
      queryKey: ['categories', 'sub-categories'] as const,
      queryFn: () => listSubCategories(api),
      refetchInterval: POLL.adminList,
    }),
};
