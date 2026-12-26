'use client';

import Link from 'next/link';
import { ArrowUpRight, CircleCheck, Gavel, Lock, Mail, Megaphone } from 'lucide-react';
import { nameOf, pictureAddressOfListing, type Auction } from '@oxneer/api';
import { cn, Skeleton } from '@oxneer/ui';

import { DateTime } from '@/components/common/DateTime';
import { Picture } from '@/components/common/files/Picture';
import { Money } from '@/components/common/Money';
import { useNow } from '@/hooks/useNow';

import { pictureListingIdOf } from './auction-unit';
import { browseTimingOf, TIMING_LABEL } from './browse-timing';
import { BrowseTimingValue } from './BrowseTimingValue';
import { wordsOf } from './direction-words';
import { ownInvitationStateOf, type OwnInvitationState } from './own-invitation';
import { PublicStatusBadge } from './PublicStatusBadge';

/** How often a card looks whether its start has come within a day. Its countdown moves by itself. */
const LOOKS_AT_THE_CLOCK_EVERY = 30_000;

/** "Selling · Electronics · Mobile": what the auctioneer does, and what the auction is filed under. */
function kindLine(auction: Auction): string {
  const filedUnder = [...auction.categories, ...auction.subCategories].map((each) => each.name);
  return [wordsOf(auction).side, ...filedUnder].join(' · ');
}

/** One auction in the browse grid. The whole card is a link to the auction's page. */
export function PublicAuctionCard({ auction }: { auction: Auction }) {
  const now = useNow(LOOKS_AT_THE_CLOCK_EVERY);
  const timing = browseTimingOf(auction, now.getTime());
  const ownState = ownInvitationStateOf(auction);
  const isPrivate = nameOf(auction.accessibility) === 'PRIVATE';
  const listingId = pictureListingIdOf(auction);

  return (
    <Link
      href={`/auctions/${auction.id}`}
      data-slot="auction-card"
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card transition-[border-color,box-shadow] duration-200 ease-out hover:border-primary/50 hover:shadow-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <div className="aspect-[16/9] w-full overflow-hidden border-b border-border bg-muted">
        <Picture
          address={listingId && pictureAddressOfListing(listingId)}
          // The title is written below the picture.
          alt=""
          fallback={<NoPicture />}
          className="h-full w-full"
        />
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-3">
          <PublicStatusBadge status={auction.status} size="sm" />
          {isPrivate && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Lock className="h-3 w-3" aria-hidden />
              Private
            </span>
          )}
        </div>

        <h3 className="mt-3 line-clamp-2 font-display text-lg font-semibold leading-snug text-foreground text-balance transition-colors group-hover:text-primary">
          {auction.title}
        </h3>
        <p className="mt-1 truncate text-xs text-muted-foreground">{kindLine(auction)}</p>

        {ownState && <OwnState state={ownState} />}

        <div className="mt-auto pt-5">
          <dl className="flex items-end justify-between gap-4 border-t border-border pt-4">
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">{wordsOf(auction).openingPrice}</dt>
              <dd className="font-display text-xl font-semibold text-foreground">
                <Money amount={auction.unit?.openingPrice} currency={auction.settings.currency} />
              </dd>
            </div>
            {timing.kind !== 'NONE' && (
              <div className="min-w-0 text-right">
                <dt className="text-xs text-muted-foreground">{TIMING_LABEL[timing.kind]}</dt>
                <dd
                  className={cn(
                    'text-sm font-medium',
                    timing.kind === 'CLOSES_IN' ? 'text-success' : 'text-foreground',
                  )}
                >
                  <BrowseTimingValue timing={timing} />
                </dd>
              </div>
            )}
          </dl>
          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="min-w-0 text-xs text-muted-foreground">
              {auction.schedule?.endTime && timing.kind !== 'CLOSES_IN' && (
                <>
                  Ends <DateTime value={auction.schedule.endTime} />
                </>
              )}
            </p>
            <p className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
              View auction
              <ArrowUpRight
                className="h-4 w-4 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                aria-hidden
              />
            </p>
          </div>
        </div>
      </div>
    </Link>
  );
}

/** In place of the picture of a listing that has none. */
function NoPicture() {
  return (
    <div
      data-slot="auction-card-no-picture"
      className="grid h-full w-full place-items-center text-muted-foreground"
    >
      <Gavel className="h-10 w-10 opacity-30" aria-hidden />
    </div>
  );
}

const TAKES_PART = 'bg-success/10 text-success';
const HAS_TO_ANSWER = 'bg-info/10 text-info';

/** What the auction is to the signed-in person: invited, told about it, joined, accepted. */
function OwnState({ state }: { state: OwnInvitationState }) {
  return (
    <p
      data-slot="auction-card-own-state"
      data-state={state.kind}
      className={cn(
        'mt-3 flex items-start gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium',
        state.kind === 'JOINED' || state.kind === 'ACCEPTED' ? TAKES_PART : HAS_TO_ANSWER,
      )}
    >
      <OwnStateText state={state} />
    </p>
  );
}

const OWN_STATE_ICON = 'mt-px h-3.5 w-3.5 shrink-0';

function OwnStateText({ state }: { state: OwnInvitationState }) {
  switch (state.kind) {
    case 'INVITED':
      return (
        <>
          <Mail className={OWN_STATE_ICON} aria-hidden />
          <span>
            Invited
            {state.acceptBy && (
              <>
                : accept by <DateTime value={state.acceptBy} />
              </>
            )}
          </span>
        </>
      );
    case 'ANNOUNCED':
      return (
        <>
          <Megaphone className={OWN_STATE_ICON} aria-hidden />
          <span>
            Told about it
            {state.joinBefore && (
              <>
                : join before <DateTime value={state.joinBefore} />
              </>
            )}
          </span>
        </>
      );
    case 'JOINED':
      return (
        <>
          <CircleCheck className={OWN_STATE_ICON} aria-hidden />
          <span>Joined</span>
        </>
      );
    case 'ACCEPTED':
      return (
        <>
          <CircleCheck className={OWN_STATE_ICON} aria-hidden />
          <span>Accepted</span>
        </>
      );
  }
}

/** Placeholder shaped like a card while the grid loads. */
export function PublicAuctionCardSkeleton() {
  return (
    <div
      aria-hidden
      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card"
    >
      <Skeleton className="aspect-[16/9] w-full rounded-none" />
      <div className="p-5">
        <Skeleton className="h-5 w-20 rounded-full" />
        <Skeleton className="mt-4 h-5 w-4/5" />
        <Skeleton className="mt-2 h-3 w-3/5" />
        <div className="mt-6 flex items-end justify-between border-t border-border pt-4">
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-4 w-32" />
        </div>
        <div className="mt-4 flex justify-between">
          <Skeleton className="h-3 w-36" />
          <Skeleton className="h-4 w-24" />
        </div>
      </div>
    </div>
  );
}
