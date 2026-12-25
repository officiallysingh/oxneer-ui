'use client';

import { publishAuction, type Auction } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { api } from '@/lib/api';
import { isRoutedProblem } from '@/lib/problem-routing';

import { auctionTitle } from '../_lib/auction-display';
import {
  entryCloseOf,
  leadProblemOf,
  missingOf,
  NO_ANSWER,
  refusalOf,
  type EntryCloseAnswer,
  type PublishRefusal,
} from '../_lib/publish';
import { auctionQueries } from './auctionQueries';
import { auctionSetupQueries } from './auctionSetupQueries';
import { modelQueries } from './modelQueries';

/** What publishing needs of the auction: a row of the list has it. */
export type AuctionToPublish = Pick<Auction, 'id' | 'title'>;

/**
 * Publishing one auction, for the dialog that asks before it: the setup summary says whether it
 * can be published and whether the auctioneer must first say until when people can enter. The
 * summary is read when the dialog opens, and again whenever the backend's refusal shows that it
 * no longer holds.
 */
export function usePublishAuction(
  auction: AuctionToPublish,
  onClose: () => void,
  /** Told once the auction is published, before the dialog closes. */
  onPublished?: () => void,
) {
  const queryClient = useQueryClient();
  const summary = useQuery(auctionSetupQueries.summary(auction.id));
  const asksEntryClose = summary.data?.entryCloseRequired === true;
  const entryCloseTypes = useQuery({ ...modelQueries.entryCloseTypes(), enabled: asksEntryClose });
  const [answer, setAnswer] = useState<EntryCloseAnswer>(NO_ANSWER);
  const [refusal, setRefusal] = useState<PublishRefusal | null>(null);

  const readAuctionsAgain = () => queryClient.invalidateQueries({ queryKey: auctionQueries.all });

  const publication = useMutation({
    // The answer is sent only where it is asked for: anywhere else the backend refuses it.
    mutationFn: () =>
      publishAuction(
        api,
        auction.id,
        asksEntryClose ? (entryCloseOf(answer) ?? undefined) : undefined,
      ),
    onSuccess: () => {
      toast.success(`Published “${auctionTitle(auction)}”`);
      void readAuctionsAgain();
      onPublished?.();
      onClose();
    },
    onError: (problem) => {
      // A change at the same moment: the app says so and reads everything again.
      if (isRoutedProblem(problem)) return;

      const refused = refusalOf(problem);
      if (refused.place === 'gone') {
        toast.error(refused.sentence);
        void readAuctionsAgain();
        return onClose();
      }
      setRefusal(refused);
      if (refused.place === 'setup') void readAuctionsAgain();
    },
  });

  function answerWith(change: Partial<EntryCloseAnswer>) {
    setAnswer((before) => ({ ...before, ...change }));
    // What was refused is no longer what is entered.
    if (refusal?.place === 'lead') setRefusal(null);
  }

  const isAnswered = !asksEntryClose || entryCloseOf(answer) !== null;
  const typedLeadProblem = answer.leadAmount === '' ? null : leadProblemOf(answer);

  return {
    summary,
    /** What blocks the publishing, screen by screen. */
    missing: summary.data ? missingOf(summary.data) : [],
    isPublishable: summary.data?.publishable === true,
    asksEntryClose,
    entryCloseTypes,
    answer,
    answerWith,
    /** What is wrong with the time before the close: the backend's sentence, or the form's. */
    leadProblem: refusal?.place === 'lead' ? refusal.sentence : typedLeadProblem,
    /** A refusal that belongs to no field. */
    refusal: refusal && refusal.place !== 'lead' ? refusal.sentence : null,
    isPublishing: publication.isPending,
    canPublish: summary.data?.publishable === true && isAnswered && !publication.isPending,
    publish: () => {
      setRefusal(null);
      publication.mutate();
    },
  };
}

export type PublishAuction = ReturnType<typeof usePublishAuction>;
