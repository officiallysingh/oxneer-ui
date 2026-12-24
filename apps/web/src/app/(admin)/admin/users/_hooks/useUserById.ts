'use client';

import type { User } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { userQueries } from './userQueries';

/**
 * The user with `id`: the one on the page of the list when it is there, otherwise read by id,
 * for a link like `/admin/users?view=<id>` to a user on another page.
 */
export function useUserById(id: string | null, onThePage: User | undefined): User | null {
  const read = useQuery({
    ...userQueries.detail(id ?? ''),
    enabled: id !== null && onThePage === undefined,
  });

  if (id === null) return null;
  return onThePage ?? read.data?.data ?? null;
}
