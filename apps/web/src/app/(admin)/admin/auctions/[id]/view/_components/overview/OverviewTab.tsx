'use client';

import type { Auction } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/hooks/useSession';
import { statusNameOf } from '@/lib/auction/status';
import { P } from '@/lib/permissions';

import { participantQueries } from '../../_hooks/participantQueries';
import { roundFactsOf, statusNoteOf } from '../../_lib/overview';
import { AuctioneersCard } from './AuctioneersCard';
import { RoundCard } from './RoundCard';
import { ScheduleCard } from './ScheduleCard';
import { StatusNoteCard } from './StatusNoteCard';

/**
 * The steps of the auction, read only where the overview names one: the step the winner of an
 * unfulfilled auction missed. A viewer who may not read the steps is told without the name.
 */
function useStepsToName(auction: Auction) {
  const { viewer } = useSession();
  const namesAStep = statusNameOf(auction.status) === 'UNFULFILLED';
  const steps = useQuery({
    ...participantQueries.steps(auction.id),
    enabled: namesAStep && viewer.can(P.auctionWorkflow.read),
  });
  return steps.data;
}

/**
 * Where the auction stands: what its status carries, when it runs and closes, its round once it
 * has started, and who is emailed about it. Everything is the auction's own read, which the
 * view reads again while the auction can change.
 */
export function OverviewTab({ auction }: { auction: Auction }) {
  const note = statusNoteOf(auction, useStepsToName(auction));
  const round = roundFactsOf(auction);

  return (
    <div data-slot="overview-tab" className="space-y-4">
      {note && <StatusNoteCard note={note} auctionZone={auction.settings?.timeZone ?? undefined} />}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <ScheduleCard auction={auction} />
        {round && <RoundCard round={round} auction={auction} />}
        <AuctioneersCard auction={auction} />
      </div>
    </div>
  );
}
