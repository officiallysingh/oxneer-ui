import { CalendarClock } from 'lucide-react';
import type { Auction } from '@oxneer/api';

import { DetailRow } from '@/components/common/admin/SectionCard';
import { DateTime } from '@/components/common/DateTime';

import { closeOf, entryOf, timesInWords, type CloseFacts } from '../../_lib/overview';
import { OverviewCard, RowNote } from './OverviewCard';

function whatMovedTheClose(close: CloseFacts): string {
  if (close.movedBy === 'late-start') return 'The auction started late, and its whole run moved.';
  return `Moved ${timesInWords(close.extensions)} by late offers.`;
}

/**
 * When the auction runs: its start, its end as scheduled, the close as it stands now where late
 * offers or a late start moved it, how far it can still move, and until when people can enter.
 */
export function ScheduleCard({ auction }: { auction: Auction }) {
  const auctionZone = auction.settings?.timeZone ?? undefined;
  const close = closeOf(auction);
  const entry = entryOf(auction);
  const start = auction.schedule?.startTime;

  return (
    <OverviewCard title="Schedule" icon={CalendarClock}>
      {!start && (
        <p className="px-4 py-3 text-sm text-muted-foreground">
          This auction has no dates yet. They are set on the schedule screen of its setup.
        </p>
      )}
      {start && (
        <DetailRow label="Start">
          <DateTime value={start} auctionZone={auctionZone} />
        </DetailRow>
      )}
      {close.scheduled && (
        <DetailRow label={close.movedBy ? 'Scheduled end' : 'End'}>
          <DateTime value={close.scheduled} auctionZone={auctionZone} />
        </DetailRow>
      )}
      {close.movedBy && (
        <DetailRow label="Current close">
          <DateTime value={close.current} auctionZone={auctionZone} />
          <RowNote>{whatMovedTheClose(close)}</RowNote>
        </DetailRow>
      )}
      {close.latestPossible && (
        <DetailRow label="Latest possible close">
          <DateTime value={close.latestPossible} auctionZone={auctionZone} />
          <RowNote>Late offers can move the close no further.</RowNote>
        </DetailRow>
      )}
      {entry.closesAt && (
        <DetailRow label="Entry closes">
          <DateTime value={entry.closesAt} auctionZone={auctionZone} />
          {entry.rule && <RowNote>{entry.rule}</RowNote>}
        </DetailRow>
      )}
      {auctionZone && <DetailRow label="Auction time zone">{auctionZone}</DetailRow>}
    </OverviewCard>
  );
}
