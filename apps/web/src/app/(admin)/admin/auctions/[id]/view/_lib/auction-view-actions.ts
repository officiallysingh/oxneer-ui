/**
 * What the header of the view offers to do to the auction, by its status and by who is looking
 * (ui-status C.5 and S4; the brief, C, "Actions per status").
 *
 * The rules are the list's (`auctionActions`): a row and the view of one auction must never
 * disagree about what can be done to it. The view leaves out what it is itself ("View details")
 * and "Set schedule", which its "Edit setup" leads to.
 */
import type { Auction } from '@oxneer/api';

import type { ActionState, Viewer } from '@/lib/permissions';

import { auctionActions, type AuctionAction } from '../../../_lib/auction-actions';

export type AuctionViewAction = Exclude<AuctionAction, 'view' | 'schedule'>;

const NOT_OF_THE_VIEW: readonly AuctionAction[] = ['view', 'schedule'];
/** These end the auction for everyone: they sit in the menu, away from the buttons. */
const ENDS_THE_AUCTION: readonly AuctionViewAction[] = ['cancel', 'delete'];

function isOfTheView(state: ActionState<AuctionAction>): state is ActionState<AuctionViewAction> {
  return !NOT_OF_THE_VIEW.includes(state.action);
}

/**
 * The header's actions, in their order. One the viewer lacks the permission for, or that the
 * status rules out, is not in the list; one the viewer may do, but not to this auction yet, is
 * there disabled with the reason.
 */
export function auctionViewActions(
  auction: Pick<Auction, 'status'>,
  viewer: Viewer,
): ActionState<AuctionViewAction>[] {
  return auctionActions(auction, viewer).filter(isOfTheView);
}

/** The actions shown as buttons: they lead into the setup. */
export function buttonsOf(
  actions: readonly ActionState<AuctionViewAction>[],
): ActionState<AuctionViewAction>[] {
  return actions.filter((state) => !ENDS_THE_AUCTION.includes(state.action));
}

/** The actions of the "More actions" menu: they end the auction. */
export function menuOf(
  actions: readonly ActionState<AuctionViewAction>[],
): ActionState<AuctionViewAction>[] {
  return actions.filter((state) => ENDS_THE_AUCTION.includes(state.action));
}
