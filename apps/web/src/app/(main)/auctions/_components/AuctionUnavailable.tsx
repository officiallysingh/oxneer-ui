'use client';

import Link from 'next/link';
import { Ban, CalendarX, LogIn, MailX, type LucideIcon } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { ProblemState } from '@/components/common/admin/ProblemState';
import { useSignOut } from '@/hooks/useSession';
import { signInUrl } from '@/lib/routes';

import { auctionPageWith } from '../_lib/invitation-answer';
import { outExplainedInWords, outInWords } from '../_lib/out-words';
import type { Ending } from '../_lib/viewer-state';
import { PageNote } from './PageNote';

const BROWSE = { href: '/#auctions', label: 'Browse auctions' };

interface AuctionGoneProps {
  auctionId: string;
  /** The page showed the auction until now: it ended under the screen. */
  wasShown: boolean;
  isSignedIn: boolean;
  /** How the person's invitation or participation ended, where their own record says so. */
  ending: Ending | null;
  /** The person's record was read, and they have none in this auction. */
  hasNoRecord: boolean;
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
  return {
    icon: ending.why === 'REVOKED' ? Ban : MailX,
    title: outInWords(ending.why).title,
    hint: outExplainedInWords(ending.why, ending.reason).text,
  };
}

/**
 * Whoever is invited is shown the auction, or has a record that says how the invitation ended.
 * Someone signed in who came by an invitation link and has no record at all followed a link
 * that was sent to another address. A record that could not be read proves nothing of the kind.
 */
function isAnothersInvitation({ isSignedIn, ending, hasNoRecord, linkCode }: AuctionGoneProps) {
  return isSignedIn && ending === null && hasNoRecord && linkCode !== null;
}

function goneWordsOf(gone: AuctionGoneProps): GoneWords {
  const { wasShown, isSignedIn, ending } = gone;
  if (ending) return wordsOfEnding(ending);
  if (isAnothersInvitation(gone)) {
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

/** Signs this account out and leads to the sign-in, which comes back to `comeBackTo`. */
function SignInWithAnotherAccount({ comeBackTo }: { comeBackTo: string }) {
  const { signOut, isSigningOut, hasSignedOut } = useSignOut(signInUrl(comeBackTo));

  return (
    <Button onClick={signOut} disabled={isSigningOut || hasSignedOut}>
      <LogIn aria-hidden />
      Sign in with another account
    </Button>
  );
}

/**
 * The backend does not show this auction to this person. It says the same for an auction that
 * has ended, for a private one and for a link that is not right (BF-40-03), so only a page that
 * showed the auction a moment ago knows that it ended, and only the person's own record knows
 * that their invitation to it is over. An ended or private auction is shown to the people it
 * concerns, so someone not signed in is offered to sign in, and comes back with the code of the
 * invitation link they followed; someone who followed another account's link is offered to
 * change the account the same way.
 */
export function AuctionGone(props: AuctionGoneProps) {
  const { auctionId, isSignedIn, linkCode } = props;
  const { icon, title, hint } = goneWordsOf(props);
  const thisPage = auctionPageWith(auctionId, linkCode);

  return (
    <PageNote
      data-slot="auction-gone"
      data-ending={props.ending?.why}
      icon={icon}
      title={title}
      action={
        <div className="flex flex-wrap items-center justify-center gap-2">
          {!isSignedIn && (
            <Button asChild>
              <Link href={signInUrl(thisPage)}>
                <LogIn aria-hidden />
                Sign in
              </Link>
            </Button>
          )}
          {isAnothersInvitation(props) && <SignInWithAnotherAccount comeBackTo={thisPage} />}
          <Button asChild variant="outline">
            <Link href={BROWSE.href}>{BROWSE.label}</Link>
          </Button>
        </div>
      }
    >
      <p className="break-words">{hint}</p>
    </PageNote>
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
