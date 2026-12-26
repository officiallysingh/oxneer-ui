'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronLeft, Clock, Copy, Lock, TrendingUp } from 'lucide-react';
import { labelOf, type Auction } from '@oxneer/api';
import { Button, cn } from '@oxneer/ui';

import { AuctionStatusBadge } from '@/components/common/admin/AuctionStatusBadge';
import { Pill } from '@/components/common/admin/Pill';
import Tip from '@/components/common/admin/Tip';
import { Countdown } from '@/components/common/Countdown';
import { DateTime } from '@/components/common/DateTime';
import { causeInWords, statusDetailsOf } from '@/lib/auction/status';
import { copyText } from '@/lib/clipboard';

import { auctionTitle, shortWordOf } from '../../../_lib/auction-display';
import { countdownOf, whoChanged, type HeaderCountdown } from '../_lib/stage';

interface AuctionViewHeaderProps {
  auction: Auction;
  /** What the viewer may do to the auction now: buttons and a menu. */
  actions: ReactNode;
  /** The tab strip, drawn along the bottom edge of the header. */
  tabs: ReactNode;
}

const FOCUS_RING = 'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring';

function shortId(id: string): string {
  return id.length > 12 ? `${id.slice(0, 6)}…${id.slice(-4)}` : id;
}

function Breadcrumb({ title }: { title: string }) {
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
      <Link
        href="/admin/auctions"
        className={cn(
          'inline-flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-md text-muted-foreground transition-colors hover:text-foreground',
          FOCUS_RING,
        )}
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
        All auctions
      </Link>
      {/* On a phone the title right below says the same thing. */}
      <span className="hidden text-muted-foreground sm:inline" aria-hidden>
        /
      </span>
      <span className="hidden truncate font-semibold text-foreground sm:inline" aria-current="page">
        {title}
      </span>
    </nav>
  );
}

/** The platform's status, since when, who set it, and why where the status has a cause. */
function StatusLine({ auction }: { auction: Auction }) {
  const who = whoChanged(auction.status);
  const cause = causeInWords(statusDetailsOf(auction.status));

  return (
    <div
      data-slot="auction-status-line"
      className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground"
    >
      <AuctionStatusBadge status={auction.status} />
      <span>
        since <DateTime value={auction.status.changedAt} />
        {who && <> by {who}</>}
      </span>
      {cause && (
        <>
          {/* On a phone the cause has a line of its own, which needs no divider. */}
          <span aria-hidden className="hidden sm:inline">
            ·
          </span>
          <span className="w-full font-medium text-foreground sm:w-auto">{cause}</span>
        </>
      )}
    </div>
  );
}

/** Direction, access, the reference and the id to copy. */
function Facts({ auction }: { auction: Auction }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <Pill tone="muted">
        <TrendingUp className="h-3.5 w-3.5" aria-hidden />
        <span title={labelOf(auction.direction)}>{shortWordOf(auction.direction)}</span>
      </Pill>
      <Pill tone="muted">
        <Lock className="h-3.5 w-3.5" aria-hidden />
        <span title={labelOf(auction.accessibility)}>{shortWordOf(auction.accessibility)}</span>
      </Pill>
      {auction.referenceId && <span>Ref {auction.referenceId}</span>}
      <Tip label="Copy auction ID">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void copyText(auction.id, 'Copied the auction ID')}
          aria-label={`Copy auction ID ${auction.id}`}
          className="h-8 gap-1 px-1 font-mono text-xs font-normal tabular-nums text-muted-foreground hover:bg-transparent hover:text-foreground [&_svg]:size-3.5"
        >
          <Copy aria-hidden />
          {shortId(auction.id)}
        </Button>
      </Tip>
    </div>
  );
}

function CountdownBox({ countdown, timeZone }: { countdown: HeaderCountdown; timeZone?: string }) {
  return (
    <div
      data-slot="auction-countdown"
      className="flex items-center gap-3 rounded-md border border-policy-border bg-policy px-4 py-2.5 text-policy-foreground"
    >
      <Clock className="h-5 w-5 shrink-0" aria-hidden />
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide">{countdown.label}</p>
        <Countdown
          to={countdown.to}
          ended={countdown.ended}
          className="block font-display text-xl font-semibold"
        />
        <DateTime value={countdown.to} auctionZone={timeZone} className="block text-xs" />
      </div>
    </div>
  );
}

/** Who the auction is, where it stands, and what can be done to it now. */
export function AuctionViewHeader({ auction, actions, tabs }: AuctionViewHeaderProps) {
  const title = auctionTitle(auction);
  const countdown = countdownOf(auction);

  return (
    <header className="flex flex-col gap-4 border border-border bg-card px-4 pt-4 sm:px-6 sm:pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumb title={title} />
        {actions}
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          <StatusLine auction={auction} />
          <Facts auction={auction} />
        </div>
        {countdown && (
          <CountdownBox countdown={countdown} timeZone={auction.settings?.timeZone ?? undefined} />
        )}
      </div>

      {tabs}
    </header>
  );
}
