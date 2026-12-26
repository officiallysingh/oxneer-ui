'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CloudOff, Loader2, Lock, RefreshCw } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { ListEmptyState } from '@/components/common/admin/ListEmptyState';
import { useSession } from '@/hooks/useSession';
import { canEnterAdmin } from '@/lib/permissions';
import { ROUTES, signInUrl } from '@/lib/routes';

interface FollowEmailLinkProps {
  /** The page of this app the link names. */
  page: string;
  /** The page is one of the administration: a link from an email to an auction's staff. */
  isForStaff?: boolean;
}

/**
 * Takes the person to the page a link of an email names. Whoever is not signed in signs in
 * first and is taken on afterwards. What they may see on the page, the page decides; only
 * someone who cannot enter the administration at all is told so here, since the administration
 * would send them to the home page without a word.
 */
export function FollowEmailLink({ page, isForStaff = false }: FollowEmailLinkProps) {
  const router = useRouter();
  const { isSignedIn, isLoading, isError, viewer, refresh } = useSession();
  const isKnown = !isLoading && !isError;
  const isKeptOut = isKnown && isSignedIn && isForStaff && !canEnterAdmin(viewer);

  useEffect(() => {
    if (!isKnown || isKeptOut) return;
    router.replace(isSignedIn ? page : signInUrl(page));
  }, [isKnown, isKeptOut, isSignedIn, page, router]);

  if (isError) {
    return (
      <Centered slot="email-link-problem">
        <ListEmptyState
          icon={CloudOff}
          title="We couldn’t open your link"
          hint="The server did not answer, so we don’t know whether you are signed in. Check your connection and try again."
          action={
            <Button onClick={() => void refresh()}>
              <RefreshCw aria-hidden />
              Try again
            </Button>
          }
        />
      </Centered>
    );
  }

  if (isKeptOut) {
    return (
      <Centered slot="email-link-no-access">
        <ListEmptyState
          icon={Lock}
          title="This link is for the auction’s staff"
          hint={`You are signed in as ${viewer.username}, who has no access to the administration. Sign in with the account the email was sent to.`}
          action={
            <Button asChild variant="outline">
              <Link href={ROUTES.home}>Browse auctions</Link>
            </Button>
          }
        />
      </Centered>
    );
  }

  return (
    <div
      data-slot="email-link-opening"
      role="status"
      className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-muted-foreground"
    >
      <Loader2 className="size-8 animate-spin" aria-hidden />
      <p className="text-sm">Opening your link…</p>
    </div>
  );
}

function Centered({ slot, children }: { slot: string; children: React.ReactNode }) {
  return (
    <div data-slot={slot} className="flex min-h-[60vh] items-center justify-center px-4">
      {children}
    </div>
  );
}
