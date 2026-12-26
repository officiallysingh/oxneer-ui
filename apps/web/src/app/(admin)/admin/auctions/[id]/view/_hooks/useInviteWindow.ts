'use client';

import { useEffect, useState } from 'react';
import type { Auction, Step } from '@oxneer/api';

import { useSession } from '@/hooks/useSession';
import { P } from '@/lib/permissions';

import { inviteWindowOf, type InviteWindow } from '../_lib/invite';

export interface InviteOffer {
  /** Whether the viewer holds the permission to invite: without it nothing of inviting shows. */
  mayInvite: boolean;
  /** Whether "Invite people" is offered now. */
  isOffered: boolean;
  window: InviteWindow;
}

/** The longest a browser's timer waits: a longer wait would fire at once. */
const LONGEST_TIMER_MS = 2 ** 31 - 1;

/**
 * Whether the viewer can invite people now, and until when. It is looked at again the moment
 * invitations close, so the button goes while the screen is open.
 */
export function useInviteWindow(auction: Auction, steps: readonly Step[] | undefined): InviteOffer {
  const { viewer } = useSession();
  const [now, setNow] = useState(() => Date.now());
  const mayInvite = viewer.can(P.participants.invite);
  const window = inviteWindowOf(auction, steps, now);
  const closesAt = window.state === 'open' ? window.until : null;

  useEffect(() => {
    if (closesAt === null) return;
    const wait = Math.min(Math.max(closesAt - Date.now(), 0), LONGEST_TIMER_MS);
    const timer = setTimeout(() => setNow(Date.now()), wait);
    return () => clearTimeout(timer);
  }, [closesAt, now]);

  return { mayInvite, isOffered: mayInvite && window.state === 'open', window };
}
