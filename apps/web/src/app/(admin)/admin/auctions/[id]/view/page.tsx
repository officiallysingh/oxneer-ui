'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { isApiProblem } from '@oxneer/api';

import { ProblemState } from '@/components/common/admin/ProblemState';

import { AuctionViewContent } from './_components/AuctionViewContent';
import { AuctionViewSkeleton } from './_components/AuctionViewSkeleton';
import { auctionViewQueries } from './_hooks/auctionViewQueries';

const AUCTIONS = '/admin/auctions';
const BACK_TO_AUCTIONS = { href: AUCTIONS, label: 'Back to auctions' };

/** The auction is no longer there: a draft someone deleted while the view was open. */
function isGone(problem: unknown): boolean {
  return isApiProblem(problem) && problem.status === 404;
}

export default function AuctionViewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const read = useQuery(auctionViewQueries.auction(id));
  const [wasDeleted, setWasDeleted] = useState(false);

  const leaveForTheList = () => {
    setWasDeleted(true);
    router.replace(AUCTIONS);
  };

  // The viewer deleted it: the list opens, and the read that now answers "not found" is not shown.
  if (wasDeleted) return <AuctionViewSkeleton />;

  if (read.isError && (!read.data || isGone(read.error))) {
    return (
      <ProblemState
        problem={read.error}
        what="auction"
        onRetry={() => void read.refetch()}
        back={BACK_TO_AUCTIONS}
      />
    );
  }
  if (!read.data) return <AuctionViewSkeleton />;

  return (
    <AuctionViewContent auction={read.data} isStale={read.isError} onDeleted={leaveForTheList} />
  );
}
