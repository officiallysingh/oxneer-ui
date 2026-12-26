'use client';

import { useState } from 'react';
import type { Auction } from '@oxneer/api';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { useSession } from '@/hooks/useSession';
import { statusNameOf } from '@/lib/auction/status';
import { P } from '@/lib/permissions';

import { historyEntriesOf } from '../_lib/history';
import { historySubjectsOf, subjectOfKey } from '../_lib/history-subjects';
import { isSetupFrozen } from '../_lib/people';
import { auctionViewQueries } from './auctionViewQueries';
import { participantQueries } from './participantQueries';

/**
 * Whose history can be chosen. A part's history needs the part's own audit permission, and the
 * permission to read the parts at all: without it there are no names to choose from.
 */
function useHistorySubjects(auction: Auction) {
  const { viewer } = useSession();
  const steps = useQuery({
    ...participantQueries.steps(auction.id, isSetupFrozen(statusNameOf(auction.status))),
    enabled: viewer.can(P.auctionWorkflow.read) && viewer.can(P.auctionWorkflow.audit),
  });
  const policies = useQuery({
    ...auctionViewQueries.policies(auction.id),
    enabled: viewer.can(P.auctionPolicies.read) && viewer.can(P.auctionPolicies.audit),
  });
  const withUnit = useQuery({
    ...auctionViewQueries.unit(auction.id),
    enabled: viewer.can(P.auctionUnits.read) && viewer.can(P.auctionUnits.audit),
  });

  return historySubjectsOf(auction.id, {
    steps: steps.data,
    policies: policies.data,
    unit: withUnit.data?.unit,
  });
}

/**
 * The History tab: whose history is shown, its entries read so far, and the way to older ones.
 * The times are worded in the auction's zone.
 */
export function useHistory(auction: Auction) {
  const subjects = useHistorySubjects(auction);
  const [chosenKey, setChosenKey] = useState<string | null>(null);
  const subject = subjectOfKey(subjects, chosenKey);
  const read = useInfiniteQuery(auctionViewQueries.history(auction.id, subject.record, subject.id));
  const changes = read.data?.pages.flat() ?? [];

  return {
    subjects,
    subject,
    choose: setChosenKey,
    entries: historyEntriesOf(changes, auction.settings.timeZone),
    isLoading: read.isPending,
    /** The read failed with nothing read before. */
    problem: read.isError && !read.data ? read.error : null,
    /** A later read failed: what shows is what was read before. */
    isStale: read.isError && Boolean(read.data),
    isReading: read.isFetching && !read.isFetchingNextPage,
    readAgain: () => void read.refetch(),
    hasOlder: read.hasNextPage,
    isReadingOlder: read.isFetchingNextPage,
    showOlder: () => void read.fetchNextPage(),
  };
}

export type History = ReturnType<typeof useHistory>;
