'use client';

import Link from 'next/link';
import { Ban, CalendarX, LogIn, MailX, type LucideIcon } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { ListEmptyState } from '@/components/common/admin/ListEmptyState';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { signInUrl } from '@/lib/routes';

import { auctionPageWith } from '../_lib/invitation-answer';
import { outInWords } from '../_lib/out-words';
import type { Ending } from '../_lib/viewer-state';

const BROWSE = { href: '/#auctions', label: 'Browse auctions' };

interface AuctionGoneProps {
  auctionId: string;
  /** The page showed the auction until now: it ended under the screen. */
  wasShown: boolean;
  isSignedIn: boolean;
  /** How the person's invitation or participation ended, where their own record says so. */
  ending: Ending | null;
  /** The code of the invitation link the person came by, where they came by one. */
  linkCode: string | null;
}

interface GoneWords {
  icon: LucideIcon;
  title: string;
  hint: string;
}

/** A private auction is not shown to someone whose invitation is over: their record says why. */
function wordsOfEnding(ending: Ending): GoneWords {
  const { title, whatNow } = outInWords(ending.why);
  const hint = [ending.reason, whatNow].filter(Boolean).join(' ');
  return {
    icon: ending.why === 'REVOKED' ? Ban : MailX,
    title,
    hint: hint || 'The auctioneer took you out of this auction.',
  };
}

function goneWordsOf({ wasShown, isSignedIn, ending, linkCode }: AuctionGoneProps): GoneWords {
  if (ending) return wordsOfEnding(ending);
  // Whoever is invited is shown the auction. So this account is not: the link was another's.
  if (isSignedIn && linkCode !== null) {
    return {
      icon: MailX,
      title: 'This invitation is not for this account',
      hint: 'It was sent to another email address, or it was withdrawn. Sign in with the account whose email received it.',
    };
  }

  const forWhom = isSignedIn
    ? 'Its result is shown to the people who took part in it.'
    : 'If you took part in it or were invited to it, sign in to see it.';
  return {
    icon: CalendarX,
    title: wasShown ? 'This auction has ended' : 'This auction is not open',
    hint: wasShown ? forWhom : `It has ended, or it is private. ${forWhom}`,
  };
}

/**
 * The backend does not show this auction to this person. It says the same for an auction that
 * has ended, for a private one and for a link that is not right (BF-40-03), so only a page that
 * showed the auction a moment ago knows that it ended, and only the person's own record knows
 * that their invitation to it is over. An ended or private auction is shown to the people it
 * concerns, so someone not signed in is offered to sign in, and comes back with the code of the
 * invitation link they followed.
 */
export function AuctionGone(props: AuctionGoneProps) {
  const { auctionId, isSignedIn, linkCode } = props;
  const { icon, title, hint } = goneWordsOf(props);

  return (
    <div
      data-slot="auction-gone"
      data-ending={props.ending?.why}
      className="flex min-h-[60vh] items-center justify-center px-4"
    >
      <ListEmptyState
        icon={icon}
        title={title}
        hint={hint}
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            {!isSignedIn && (
              <Button asChild>
                <Link href={signInUrl(auctionPageWith(auctionId, linkCode))}>
                  <LogIn aria-hidden />
                  Sign in
                </Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href={BROWSE.href}>{BROWSE.label}</Link>
            </Button>
          </div>
        }
      />
    </div>
  );
}

/** The auction could not be read: no connection, or a fault. Reading again may help. */
export function AuctionProblem({ problem, onRetry }: { problem: unknown; onRetry: () => void }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <ProblemState problem={problem} what="auction" onRetry={onRetry} back={BROWSE} />
    </div>
  );
}
