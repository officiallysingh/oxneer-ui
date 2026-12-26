'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  Ban,
  CheckCircle2,
  ClipboardList,
  Eye,
  Gavel,
  Hourglass,
  Info,
  Loader2,
  LogIn,
  Mail,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import type { Auction, AuctionStatusName } from '@oxneer/api';
import { Button, cn } from '@oxneer/ui';

import { browseTimingOf, TIMING_LABEL } from '@/components/common/auction/browse-timing';
import { BrowseTimingValue } from '@/components/common/auction/BrowseTimingValue';
import { Countdown } from '@/components/common/Countdown';
import { wordsOf, type DirectionWords } from '@/components/common/auction/direction-words';
import { PublicStatusBadge } from '@/components/common/auction/PublicStatusBadge';
import { DateTime } from '@/components/common/DateTime';
import { Money } from '@/components/common/Money';
import { useNow } from '@/hooks/useNow';
import { statusNameOf } from '@/lib/auction/status';
import { POLL } from '@/lib/polling';
import { signInUrl } from '@/lib/routes';

import type { InvitationAnswer as OwnInvitationAnswer } from '../_hooks/useInvitationAnswer';
import { endedInWords } from '../_lib/ended-words';
import { outExplainedInWords, outInWords } from '../_lib/out-words';
import { panelPriceOf } from '../_lib/panel-price';
import { lateEntryUntil, type ViewerState } from '../_lib/viewer-state';
import { InvitationAnswer } from './InvitationAnswer';

interface AuctionActionPanelProps {
  auction: Auction;
  /** What the auction is to the person who looks. */
  state: ViewerState;
  onJoin: () => void;
  isJoining: boolean;
  /** How an invited person accepts or declines. */
  invitation: OwnInvitationAnswer;
  /** Opens the step to do next; null while no step can be completed (they wait, or are over). */
  onOpenSteps: (() => void) | null;
}

/**
 * The panel beside the auction: where it is in time, the price it opens at, and the one thing
 * this person can do next, or why there is nothing to do.
 */
export function AuctionActionPanel({
  auction,
  state,
  onJoin,
  isJoining,
  invitation,
  onOpenSteps,
}: AuctionActionPanelProps) {
  const words = wordsOf(auction);
  const zone = auction.settings.timeZone;

  return (
    <aside
      data-slot="auction-action-panel"
      data-state={state.kind}
      aria-label="Your part in this auction"
      className="rounded-xl border border-border bg-card shadow-card"
    >
      <div className="space-y-3 border-b border-border p-5">
        <PublicStatusBadge status={auction.status} size="sm" />
        <PanelTiming auction={auction} />
        <dl className="space-y-1 text-sm">
          <ScheduleRow label="Starts">
            <DateTime value={auction.schedule?.startTime} auctionZone={zone} />
          </ScheduleRow>
          <ScheduleRow label="Ends">
            <DateTime value={auction.closesAt ?? auction.schedule?.endTime} auctionZone={zone} />
          </ScheduleRow>
        </dl>
      </div>

      <PanelPrice auction={auction} words={words} />

      <div className="p-5" aria-live="polite">
        <PanelAction
          auction={auction}
          state={state}
          words={words}
          onJoin={onJoin}
          isJoining={isJoining}
          invitation={invitation}
          onOpenSteps={onOpenSteps}
        />
      </div>
    </aside>
  );
}

function ScheduleRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="w-12 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-foreground">{children}</dd>
    </div>
  );
}

/** The countdown to the start, or to the close while the auction runs. Nothing once it is over. */
function PanelTiming({ auction }: { auction: Auction }) {
  const now = useNow().getTime();
  const status = statusNameOf(auction.status);
  if (status !== 'PUBLISHED' && status !== 'LIVE') return null;

  const timing = browseTimingOf(auction, now);
  if (timing.kind === 'NONE') return null;

  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span className="text-sm text-muted-foreground">{TIMING_LABEL[timing.kind]}</span>
      <BrowseTimingValue
        timing={timing}
        className={cn(
          'font-display text-2xl font-semibold tracking-tight',
          status === 'LIVE' ? 'text-success' : 'text-foreground',
        )}
      />
    </p>
  );
}

/**
 * The price: what the auction opens at, and while it takes offers the price now. A sealed auction
 * shows none, since nobody sees an offer until the close.
 */
function PanelPrice({ auction, words }: { auction: Auction; words: DirectionWords }) {
  const price = panelPriceOf(auction);
  const currency = auction.settings.currency;

  if (price.kind === 'SEALED') {
    return (
      <div data-slot="panel-price" data-kind="SEALED" className="border-b border-border p-5">
        <p className="text-xs text-muted-foreground">Sealed {words.offer}s</p>
        <p className="mt-1 text-sm text-foreground">
          No price is shown: the {words.offer}s are opened together at the close.
        </p>
      </div>
    );
  }

  const label = {
    OPENING: words.openingPrice,
    STANDING: words.standingPrice,
    CLOCK: 'Price now',
  }[price.kind];

  return (
    <dl data-slot="panel-price" data-kind={price.kind} className="border-b border-border p-5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-display text-xl font-semibold text-foreground">
        <Money amount={price.amount} currency={currency} />
      </dd>
      {price.kind === 'CLOCK' && price.nextPrice !== null && price.nextChangeAt && (
        <dd data-slot="panel-next-price" className="mt-1 text-xs text-muted-foreground">
          Moves to <Money amount={price.nextPrice} currency={currency} /> in{' '}
          <Countdown to={price.nextChangeAt} ended="a moment" />
        </dd>
      )}
    </dl>
  );
}

interface PanelActionProps {
  auction: Auction;
  state: ViewerState;
  words: DirectionWords;
  onJoin: () => void;
  isJoining: boolean;
  invitation: OwnInvitationAnswer;
  onOpenSteps: (() => void) | null;
}

/** The next thing to do for each state of the viewer, or what there is to know instead. */
function PanelAction({
  auction,
  state,
  words,
  onJoin,
  isJoining,
  invitation,
  onOpenSteps,
}: PanelActionProps) {
  const zone = auction.settings.timeZone;

  switch (state.kind) {
    case 'VISITOR':
      return (
        <div className="space-y-2">
          <Button asChild size="lg" className="w-full">
            <Link href={signInUrl(`/auctions/${auction.id ?? ''}`)}>
              <LogIn aria-hidden />
              Sign in to join
            </Link>
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            You’ll come back here after signing in.
          </p>
          <StillOpenUntil auction={auction} />
        </div>
      );
    case 'CAN_JOIN':
      return (
        <div className="space-y-3">
          {state.announced && (
            <PanelNote icon={Mail} title="The auctioneer told you about this auction" />
          )}
          <Button size="lg" className="w-full" onClick={onJoin} disabled={isJoining}>
            {isJoining ? <Loader2 className="animate-spin" aria-hidden /> : <Gavel aria-hidden />}
            {isJoining ? 'Joining…' : 'Join auction'}
          </Button>
          <StillOpenUntil auction={auction} />
        </div>
      );
    case 'INVITED':
      return (
        <div className="space-y-3">
          <PanelNote icon={Mail} title="You are invited to this auction">
            {state.acceptBy ? (
              <>
                Accept by <DateTime value={state.acceptBy} auctionZone={zone} /> to take part.
              </>
            ) : (
              'Accept the invitation to take part.'
            )}
          </PanelNote>
          <InvitationAnswer answer={invitation} />
        </div>
      );
    case 'STEPS_OPEN':
      return (
        <div className="space-y-3">
          <PanelNote icon={CheckCircle2} tone="success" title="You take part in this auction">
            {onOpenSteps
              ? `Complete the steps to make ${words.offer}s.`
              : 'No step is open for you to do right now. The steps say what they wait for.'}
          </PanelNote>
          {onOpenSteps && (
            <Button size="lg" className="w-full" onClick={onOpenSteps}>
              <ClipboardList aria-hidden />
              Complete the steps
            </Button>
          )}
        </div>
      );
    case 'READY':
      return (
        <PanelNote icon={CheckCircle2} tone="success" title={`Ready to ${words.offer}`}>
          Every required step is done. You can {words.offer} once the auction starts.
        </PanelNote>
      );
    case 'LIVE':
      return (
        // The offer panel takes this place (track 60).
        <div data-slot="auction-live-slot">
          <PanelNote icon={Gavel} tone="success" title="The auction is live">
            You take part, and you can {words.offer}.
          </PanelNote>
          <p
            data-slot="auction-offers-not-here"
            className="mt-2 pl-6 text-sm text-muted-foreground"
          >
            Making {words.offer}s on this page is not available yet.
          </p>
        </div>
      );
    case 'ENTRY_CLOSED':
      return (
        <PanelNote icon={Eye} title="This auction can no longer be entered">
          {state.closedAt ? (
            <>
              Its entry closed at <DateTime value={state.closedAt} auctionZone={zone} />.
            </>
          ) : (
            'Its entry has closed.'
          )}
          {!state.isSignedIn && (
            // Whoever joined before reads this too while signed out: signing in is their way on.
            <span data-slot="auction-entry-closed-sign-in" className="mt-1 block">
              Taking part already?{' '}
              <Link
                href={signInUrl(`/auctions/${auction.id ?? ''}`)}
                className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
              >
                Sign in
              </Link>
            </span>
          )}
        </PanelNote>
      );
    case 'RESULT_AWAITED':
    case 'ENDED_AS_WINNER':
    case 'ENDED':
      return <EndedNote auction={auction} won={state.kind === 'ENDED_AS_WINNER'} words={words} />;
    case 'OUT':
      return (
        <PanelNote icon={Ban} tone="destructive" title={outInWords(state.why).title}>
          {outExplainedInWords(state.why, state.reason).text}
        </PanelNote>
      );
    case 'CANNOT_TAKE_PART':
      return (
        <PanelNote icon={Info} title="This account can’t take part in auctions">
          Sign in with a participant’s account to join.
        </PanelNote>
      );
    case 'NOT_PUBLISHED':
      return <PanelNote icon={Info} title="This auction is not open yet" />;
  }
}

/**
 * A running auction that still takes entries says until when. The backend decides at the click;
 * this only tells the person how long they have.
 */
function StillOpenUntil({ auction }: { auction: Auction }) {
  const now = useNow(POLL.clock).getTime();
  const until = lateEntryUntil(auction, now);
  if (!until) return null;

  return (
    <p data-slot="late-entry" className="text-center text-xs text-muted-foreground">
      You can still join until <DateTime value={until} auctionZone={auction.settings.timeZone} />.
    </p>
  );
}

/** The mark beside an ended auction's words: the winner's, the wait's, the cancellation's. */
function endedIconOf(status: AuctionStatusName, won: boolean): LucideIcon {
  if (won) return Trophy;
  if (status === 'CLOSED') return Hourglass;
  if (status === 'CANCELLED') return Ban;
  return Info;
}

interface EndedNoteProps {
  auction: Auction;
  /** The backend's answer to "did I win?". */
  won: boolean;
  words: DirectionWords;
}

/**
 * An auction that takes no more offers, in plain words: what happened, and what this person is
 * told of it. The result screen takes this place (track 60).
 */
function EndedNote({ auction, won, words }: EndedNoteProps) {
  const status = statusNameOf(auction.status);
  const ended = endedInWords(auction, won, words);

  return (
    <div data-slot="auction-ended-slot" data-status={status}>
      <PanelNote icon={endedIconOf(status, won)} tone={ended.tone} title={ended.title}>
        {ended.text}
      </PanelNote>
    </div>
  );
}

const NOTE_TONE = {
  neutral: 'text-foreground',
  success: 'text-success',
  destructive: 'text-destructive',
} as const;

interface PanelNoteProps {
  icon: LucideIcon;
  title: string;
  tone?: keyof typeof NOTE_TONE;
  /** What else there is to know, in a sentence. */
  children?: ReactNode;
}

/** A state of the viewer that is said and not done: a title, and a sentence where one is needed. */
function PanelNote({ icon: Icon, title, tone = 'neutral', children }: PanelNoteProps) {
  return (
    <div data-slot="panel-note" className="space-y-1">
      <p className={cn('flex items-start gap-2 text-sm font-medium', NOTE_TONE[tone])}>
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        {title}
      </p>
      {children && <p className="pl-6 text-sm break-words text-muted-foreground">{children}</p>}
    </div>
  );
}
