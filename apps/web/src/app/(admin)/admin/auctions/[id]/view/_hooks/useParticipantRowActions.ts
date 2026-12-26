'use client';

import type { Auction } from '@oxneer/api';

import { useNow } from '@/hooks/useNow';
import { useSession } from '@/hooks/useSession';

import { anyActionPossible, type ActionMoment } from '../_lib/participant-actions';
import { useParticipantActions, type ParticipantActions } from './useParticipantActions';

/** What a row needs to offer its actions and to run them. */
export interface RowActions {
  moment: ActionMoment;
  actions: ParticipantActions;
}

/**
 * The actions of the list's rows. `rowActions` is undefined where no row can have one (the
 * viewer holds none of the permissions, or the auction is over): the list then has no column
 * for them.
 */
export function useParticipantRowActions(auction: Auction, invitationsGoOut: boolean) {
  const { viewer } = useSession();
  const actions = useParticipantActions(auction.id);
  // An invitation's expiry and the entry's close pass while the list is open.
  const now = useNow().getTime();

  const rowActions: RowActions | undefined = anyActionPossible(auction, viewer)
    ? { moment: { auction, invitationsGoOut, now }, actions }
    : undefined;
  return { actions, rowActions };
}
