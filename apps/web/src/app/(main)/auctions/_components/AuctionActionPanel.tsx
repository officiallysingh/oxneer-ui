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
import type { Auction } from '@oxneer/api';
import { Button, cn } from '@oxneer/ui';

import { browseTimingOf, TIMING_LABEL } from '@/components/common/auction/browse-timing';
import { BrowseTimingValue } from '@/components/common/auction/BrowseTimingValue';
import { wordsOf, type DirectionWords } from '@/components/common/auction/direction-words';
import { PublicStatusBadge } from '@/components/common/auction/PublicStatusBadge';
import { DateTime } from '@/components/common/DateTime';
import { Money } from '@/components/common/Money';
import { useNow } from '@/hooks/useNow';
import { statusNameOf } from '@/lib/auction/status';
import { signInUrl } from '@/lib/routes';

import type { EndedInvitation, ViewerState } from '../_lib/viewer-state';

interface AuctionActionPanelProps {
  auction: Auction;
  /** What the auction is to the person who looks. */
  state: ViewerState;
  onJoin: () => void;
  isJoining: boolean;
  onOpenSteps: () => void;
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

      <dl className="border-b border-border p-5">
        <dt className="text-xs text-muted-foreground">{words.openingPrice}</dt>
        <dd className="mt-1 font-display text-xl font-semibold text-foreground">
          <Money amount={auction.unit?.openingPrice} currency={auction.settings.currency} />
        </dd>
      </dl>

      <div className="p-5" aria-live="polite">
        <PanelAction
          auctionId={auction.id ?? ''}
          state={state}
          words={words}
          onJoin={onJoin}
          isJoining={isJoining}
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

interface PanelActionProps {
  auctionId: string;
  state: ViewerState;
  words: DirectionWords;
  onJoin: () => void;
  isJoining: boolean;
  onOpenSteps: () => void;
}

/** The next thing to do for each state of the viewer, or what there is to know instead. */
function PanelAction({
  auctionId,
  state,
  words,
  onJoin,
  isJoining,
  onOpenSteps,
}: PanelActionProps) {
  switch (state.kind) {
    case 'VISITOR':
      return (
        <div className="space-y-2">
          <Button asChild size="lg" className="w-full">
            <Link href={signInUrl(`/auctions/${auctionId}`)}>
              <LogIn aria-hidden />
              Sign in to join
            </Link>
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            You’ll come back here after signing in.
          </p>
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
        </div>
      );
    case 'INVITED':
      return (
        <PanelNote icon={Mail} title="You are invited to this auction">
          {state.acceptBy ? (
            <>
              Accept by <DateTime value={state.acceptBy} /> with the code from the invitation email.
            </>
          ) : (
            'Accept with the code from the invitation email.'
          )}
        </PanelNote>
      );
    case 'STEPS_OPEN':
      return (
        <div className="space-y-3">
          <PanelNote icon={CheckCircle2} tone="success" title="You take part in this auction">
            Complete the steps to make {words.offer}s.
          </PanelNote>
          <Button size="lg" className="w-full" onClick={onOpenSteps}>
            <ClipboardList aria-hidden />
            Complete the steps
          </Button>
        </div>
      );
    case 'READY':
      return (
        <PanelNote icon={CheckCircle2} tone="success" title={`Ready to ${words.offer}`}>
          Every step is done. You can {words.offer} once the auction starts.
        </PanelNote>
      );
    case 'LIVE':
      return (
        <PanelNote icon={Gavel} tone="success" title="The auction is live">
          You take part, and you can {words.offer}.
        </PanelNote>
      );
    case 'ENTRY_CLOSED':
      return (
        <PanelNote icon={Eye} title="This auction can no longer be entered">
          {state.closedAt ? (
            <>
              Its entry closed at <DateTime value={state.closedAt} />.
            </>
          ) : (
            'Its entry has closed.'
          )}
        </PanelNote>
      );
    case 'RESULT_AWAITED':
      return (
        <PanelNote icon={Hourglass} title="The auction has closed">
          The result is being confirmed.
        </PanelNote>
      );
    case 'ENDED_AS_WINNER':
      return (
        <PanelNote icon={Trophy} tone="success" title="You won this auction">
          The auction has ended, and the award went to you.
        </PanelNote>
      );
    case 'ENDED':
      return <PanelNote icon={Info} title="This auction has ended" />;
    case 'OUT':
      return (
        <PanelNote icon={Ban} tone="destructive" title={OUT_IN_WORDS[state.why]}>
          {state.reason}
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

const OUT_IN_WORDS: Record<EndedInvitation, string> = {
  REVOKED: 'Your participation in this auction was revoked',
  DECLINED: 'You declined the invitation to this auction',
  EXPIRED: 'Your invitation to this auction has expired',
  CANCELLED: 'This invitation was cancelled',
};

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
      {children && <p className="pl-6 text-sm text-muted-foreground">{children}</p>}
    </div>
  );
}
