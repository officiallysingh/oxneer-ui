'use client';

import { ArrowDown, ArrowUp, Globe, Lock, UserRound } from 'lucide-react';
import { labelOf, nameOf, type Auction } from '@oxneer/api';

import { AuctionStatusBadge } from '@/components/common/admin/AuctionStatusBadge';
import { Pill } from '@/components/common/admin/Pill';
import { Countdown } from '@/components/common/Countdown';
import { Money } from '@/components/common/Money';
import { useViewerTimeZone } from '@/hooks/useViewerTimeZone';
import { statusNameOf } from '@/lib/auction/status';
import { formatDate, formatDateTime, formatMoney, formatTimeOfDay } from '@/lib/format';

import {
  auctioneerNamesOf,
  auctionTitle,
  extensionsLabel,
  lateLabel,
  livePriceOf,
  minutesLateOf,
  shortWordOf,
  statusSinceOf,
  waitingMarkOf,
  type AttentionByAuction,
} from '../../_lib/auction-display';

/** Title, reference id and auction type, and who runs the auction. */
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
      <AuctionAuctioneers auction={auction} />
    </div>
  );
}

/**
 * The status, since when the auction has it, and a mark when something waits on it: a decision
 * of the auctioneer, or a step the platform should have taken by now.
 */
export function AuctionStatusCell({
  auction,
  attention,
}: {
  auction: Auction;
  attention: AttentionByAuction;
}) {
  const viewerZone = useViewerTimeZone();
  const changedAt = auction.status.changedAt;
  const since = statusSinceOf(changedAt, viewerZone);
  const mark = waitingMarkOf(auction, statusNameOf(auction.status), attention);

  return (
    <div className="flex flex-col items-start gap-1" data-slot="auction-status-cell">
      <AuctionStatusBadge status={auction.status} size="sm" />
      {since && changedAt && (
        <p
          className="whitespace-nowrap text-xs tabular-nums text-muted-foreground"
          title={`Since ${formatDateTime(changedAt, viewerZone)}`}
        >
          since {since}
        </p>
      )}
      {mark && (
        <Pill tone="warning" dot>
          {mark}
        </Pill>
      )}
    </div>
  );
}

/**
 * The auctioneers of the auction: the first by name and the others counted, all of them in the
 * tooltip and for a screen reader. Nothing for an auction that names none.
 */
function AuctionAuctioneers({ auction }: { auction: Auction }) {
  const names = auctioneerNamesOf(auction);
  if (names.length === 0) return null;

  const [first, ...others] = names;
  return (
    <p
      className="flex items-center gap-1 text-xs text-muted-foreground"
      title={`${names.length === 1 ? 'Auctioneer' : 'Auctioneers'}: ${names.join(', ')}`}
      data-slot="auction-auctioneers"
    >
      <UserRound className="h-3 w-3 shrink-0" aria-hidden />
      <span className="sr-only">{names.length === 1 ? 'Auctioneer:' : 'Auctioneers:'}</span>
      <span className="truncate">{first}</span>
      {others.length > 0 && (
        <span className="shrink-0 tabular-nums">
          +{others.length}
          <span className="sr-only">: {others.join(', ')}</span>
        </span>
      )}
    </p>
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

  const isLive = statusNameOf(auction.status) === 'LIVE';
  const closesAt = isLive ? auction.closesAt : null;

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
      {isLive && <LiveCourse auction={auction} viewerZone={viewerZone} />}
    </div>
  );
}

/**
 * What moved a live auction off its schedule: a start the server ran late ("started 9:03 AM IST,
 * 3 minutes late") and the closes that offers pushed back ("1 extension"). Nothing for an auction
 * that runs as scheduled.
 */
function LiveCourse({ auction, viewerZone }: { auction: Auction; viewerZone: string }) {
  const startedAt = auction.round?.opensAt;
  const minutesLate = minutesLateOf(auction.schedule?.startTime, startedAt);
  const extensions = extensionsLabel(auction.round?.extensions);
  if (minutesLate === null && !extensions) return null;

  return (
    <p className="text-xs text-muted-foreground" data-slot="auction-live-course">
      {minutesLate !== null && startedAt && (
        <span className="block">
          started {formatTimeOfDay(startedAt, viewerZone)}, {lateLabel(minutesLate)}
        </span>
      )}
      {extensions && <span className="block">{extensions}</span>}
    </p>
  );
}

/**
 * The opening price of the auction's unit, in the auction's own currency; a dash until it is set.
 * While the auction is live, also the price its round stands at: the one the next offer is
 * measured from, or the one its clock shows.
 */
export function AuctionPriceCell({ auction }: { auction: Auction }) {
  const currency = auction.settings.currency;
  const livePrice = statusNameOf(auction.status) === 'LIVE' ? livePriceOf(auction.round) : null;

  return (
    <div className="whitespace-nowrap">
      <Money
        amount={auction.unit?.openingPrice}
        currency={currency}
        className="text-sm font-medium text-foreground"
      />
      {livePrice && (
        // One amount of the cell is "the money" of the row, the opening price: this one is a note.
        <p className="text-xs tabular-nums text-success" data-slot="auction-live-price">
          {livePrice.kind} {formatMoney(livePrice.amount, currency)}
        </p>
      )}
    </div>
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
