'use client';

import { findUsersToInvite, type UserToInvite } from '@oxneer/api';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { api } from '@/lib/api';

import { searchPhrasesOf } from '../_lib/invite';

const NOBODY: UserToInvite[] = [];
/** Accounts change when an administrator changes them: an answer is not kept for long. */
const FRESH_FOR_MS = 30_000;

/** The users who match what is typed into the field for whom to invite, searched as the person types. */
export function useUsersToInvite(typed: string) {
  const settled = useDebouncedValue(typed, 300);
  const phrases = searchPhrasesOf(settled);
  // The backend refuses a search without a phrase.
  const isAsked = phrases.length > 0;
  const search = useQuery({
    queryKey: ['auctions', 'users-to-invite', phrases] as const,
    queryFn: () => findUsersToInvite(api, phrases),
    staleTime: FRESH_FOR_MS,
    placeholderData: keepPreviousData,
    enabled: isAsked,
  });

  return {
    users: isAsked ? (search.data ?? NOBODY) : NOBODY,
    isSearching: (isAsked && search.isFetching) || settled !== typed,
    /** The search failed: the backend's problem, to say in the list. */
    problem: search.isError ? search.error : null,
    searchAgain: () => void search.refetch(),
  };
}
