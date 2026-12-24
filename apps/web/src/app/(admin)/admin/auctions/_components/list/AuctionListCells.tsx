'use client';

import { ArrowDown, ArrowUp, Globe, Lock } from 'lucide-react';
import { labelOf, nameOf, type Auction } from '@oxneer/api';

import { Countdown } from '@/components/common/Countdown';
import { Money } from '@/components/common/Money';
import { useViewerTimeZone } from '@/hooks/useViewerTimeZone';
import { statusNameOf } from '@/lib/auction/status';
import { formatDate, formatTimeOfDay } from '@/lib/format';

import { auctionTitle, shortWordOf } from '../../_lib/auction-display';

/** Title, reference id and auction type. */
export function AuctionIdentity({ auction }: { auction: Auction }) {
  const kind = auction.type ? labelOf(auction.type) : '';
  return (
    // Capped so a long title truncates instead of pushing the actions off-screen.
    <div className="min-w-0 max-w-[22rem]">
      <p className="truncate text-sm font-medium text-foreground">{auctionTitle(auction)}</p>
      <p className="truncate text-xs text-muted-foreground">
        {auction.referenceId && <span className="font-mono">{auction.referenceId}</span>}
        {auction.referenceId && kind && <span aria-hidden> · </span>}
        {kind}
      </p>
    </div>
  );
}

/**
 * The start in the viewer's time. While the auction is live, the time left until its close:
 * `closesAt` of the last read, which a soft close moves, not the scheduled end.
 */
export function AuctionScheduleCell({ auction }: { auction: Auction }) {
  const viewerZone = useViewerTimeZone();
  const start = auction.schedule?.startTime;
  if (!start) {
    return <span className="whitespace-nowrap text-sm text-muted-foreground">Not scheduled</span>;
  }

  const closesAt = statusNameOf(auction.status) === 'LIVE' ? auction.closesAt : null;

  return (
    <div className="whitespace-nowrap text-sm tabular-nums">
      <p className="text-foreground">{formatDate(start, viewerZone)}</p>
      {closesAt ? (
        <p className="text-xs text-success">
          Ends in <Countdown to={closesAt} ended="a moment" />
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">{formatTimeOfDay(start, viewerZone)}</p>
      )}
    </div>
  );
}

/** The opening price of the auction's unit, in the auction's own currency; a dash until it is set. */
export function AuctionPriceCell({ auction }: { auction: Auction }) {
  return (
    <Money
      amount={auction.unit?.openingPrice}
      currency={auction.settings.currency}
      className="text-sm font-medium text-foreground"
    />
  );
}

/** Who can join and which way prices move, as two quiet tags. Neither is a status,
 *  so they stay neutral; the icons tell the values apart. The backend's sentence is the tooltip. */
export function AuctionProtocolTags({ auction }: { auction: Auction }) {
  const { accessibility, direction } = auction;
  return (
    <div className="flex gap-1.5 whitespace-nowrap">
      {accessibility && (
        <ProtocolTag
          icon={nameOf(accessibility) === 'PRIVATE' ? Lock : Globe}
          label={shortWordOf(accessibility)}
          title={labelOf(accessibility)}
        />
      )}
      {direction && (
        <ProtocolTag
          icon={nameOf(direction) === 'REVERSE' ? ArrowDown : ArrowUp}
          label={shortWordOf(direction)}
          title={labelOf(direction)}
        />
      )}
    </div>
  );
}

function ProtocolTag({
  icon: Icon,
  label,
  title,
}: {
  icon: typeof Globe;
  label: string;
  title: string;
}) {
  return (
    <span
      title={title}
      className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs font-medium text-muted-foreground"
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden />
      {label}
    </span>
  );
}
