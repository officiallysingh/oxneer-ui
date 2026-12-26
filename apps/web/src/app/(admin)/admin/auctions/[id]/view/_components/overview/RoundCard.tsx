import { Activity } from 'lucide-react';
import type { Auction } from '@oxneer/api';

import { Pill } from '@/components/common/admin/Pill';
import { DetailRow } from '@/components/common/admin/SectionCard';
import { DateTime } from '@/components/common/DateTime';
import { Money } from '@/components/common/Money';

import { capitalised, timesInWords, type RoundClock, type RoundFacts } from '../../_lib/overview';
import { OverviewCard, RowNote } from './OverviewCard';

interface RoundCardProps {
  round: RoundFacts;
  auction: Auction;
}

/**
 * The round of an auction that has started: how offers are made in it, whether it still takes
 * them, when it really opened and closes, how often late offers moved its close, the standing
 * price, and the clock of a clocked round.
 */
export function RoundCard({ round, auction }: RoundCardProps) {
  const auctionZone = auction.settings?.timeZone ?? undefined;
  const currency = auction.settings.currency;
  const isOver = round.state !== null && round.state.name !== 'ACTIVE';

  return (
    <OverviewCard
      title="Round"
      icon={Activity}
      aside={round.state && <Pill tone={round.state.tone}>{round.state.label}</Pill>}
    >
      {round.kind && <DetailRow label="Offers">{round.kind}</DetailRow>}
      <DetailRow label="Opened">
        <DateTime value={round.opensAt} auctionZone={auctionZone} />
        {round.startedLate && <RowNote>Later than scheduled: the whole run moved with it.</RowNote>}
      </DetailRow>
      <DetailRow label={isOver ? 'Closed' : 'Closes'}>
        <DateTime value={round.closesAt} auctionZone={auctionZone} />
      </DetailRow>
      <DetailRow label="Close moved by late offers">
        {round.extensions > 0 ? capitalised(timesInWords(round.extensions)) : 'Not moved'}
      </DetailRow>
      {round.standingPrice !== null && (
        <DetailRow label="Standing price">
          <Money amount={round.standingPrice} currency={currency} />
        </DetailRow>
      )}
      {round.clock && <ClockRows clock={round.clock} currency={currency} zone={auctionZone} />}
    </OverviewCard>
  );
}

function ClockRows({
  clock,
  currency,
  zone,
}: {
  clock: RoundClock;
  currency: string;
  zone?: string;
}) {
  return (
    <>
      <DetailRow label="Clock price">
        <Money amount={clock.price} currency={currency} />
        {clock.tick !== null && (
          <RowNote>Moved {timesInWords(clock.tick)} since the round opened.</RowNote>
        )}
      </DetailRow>
      <DetailRow label="Next price">
        {clock.nextPrice === null ? (
          'The clock moves no further'
        ) : (
          <>
            <Money amount={clock.nextPrice} currency={currency} />
            {clock.nextChangeAt && (
              <RowNote>
                at <DateTime value={clock.nextChangeAt} auctionZone={zone} />
              </RowNote>
            )}
          </>
        )}
      </DetailRow>
    </>
  );
}
