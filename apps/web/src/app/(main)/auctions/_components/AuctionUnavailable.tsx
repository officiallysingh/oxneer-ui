'use client';

import Link from 'next/link';
import { CalendarX, LogIn } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { ListEmptyState } from '@/components/common/admin/ListEmptyState';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { signInUrl } from '@/lib/routes';

const BROWSE = { href: '/#auctions', label: 'Browse auctions' };

interface AuctionGoneProps {
  auctionId: string;
  /** The page showed the auction until now: it ended under the screen. */
  wasShown: boolean;
  isSignedIn: boolean;
}

/**
 * The backend does not show this auction to this person. It says the same for an auction that
 * has ended, for a private one and for a link that is not right (BF-40-03), so only a page that
 * showed the auction a moment ago knows that it ended. An ended or private auction is shown to
 * the people it concerns, so someone not signed in is offered to sign in.
 */
export function AuctionGone({ auctionId, wasShown, isSignedIn }: AuctionGoneProps) {
  const title = wasShown ? 'This auction has ended' : 'This auction is not open';
  const forWhom = isSignedIn
    ? 'Its result is shown to the people who took part in it.'
    : 'If you took part in it or were invited to it, sign in to see it.';
  const hint = wasShown ? forWhom : `It has ended, or it is private. ${forWhom}`;

  return (
    <div data-slot="auction-gone" className="flex min-h-[60vh] items-center justify-center px-4">
      <ListEmptyState
        icon={CalendarX}
        title={title}
        hint={hint}
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            {!isSignedIn && (
              <Button asChild>
                <Link href={signInUrl(`/auctions/${auctionId}`)}>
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
