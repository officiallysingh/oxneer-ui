'use client';

import type { Auction } from '@oxneer/api';

import { useStepsToName } from '../../_hooks/useViewReads';
import { roundFactsOf, statusNoteOf } from '../../_lib/overview';
import { AuctioneersCard } from './AuctioneersCard';
import { RoundCard } from './RoundCard';
import { ScheduleCard } from './ScheduleCard';
import { StatusNoteCard } from './StatusNoteCard';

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
        {round && (
          // Beside both cards of the first column, so none of them is pushed down by its height.
          <div data-slot="round" className="lg:row-span-2">
            <RoundCard round={round} auction={auction} />
          </div>
        )}
        <AuctioneersCard auction={auction} />
      </div>
    </div>
  );
}
