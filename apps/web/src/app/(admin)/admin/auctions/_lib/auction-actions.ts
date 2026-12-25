/**
 * What the list offers to do to an auction, by its status and by who is looking: the feature's
 * table of actions (ui-status A.6 and S4; auctioneer.md, "Status → actions → endpoints").
 */
import type { Auction } from '@oxneer/api';

import { statusNameOf } from '@/lib/auction/status';
import { P, type ActionState, type Permission, type Viewer } from '@/lib/permissions';

export type AuctionAction = 'view' | 'edit' | 'schedule' | 'publish' | 'cancel' | 'delete';

type AuctionToActOn = Pick<Auction, 'status'>;

/** A setup screen holds something to change for whoever holds one of these. */
const CHANGES_OF_THE_SETUP: readonly Permission[] = [
  P.auctions.update,
  P.auctions.schedule,
  P.auctionPolicies.create,
  P.auctionPolicies.update,
  P.auctionWorkflow.create,
  P.auctionWorkflow.update,
];

// Saving the schedule is what makes a draft "Scheduled": a draft has none, and the backend
// refuses to publish it (`auction-setup-incomplete`).
const NO_SCHEDULE_YET = 'Set its schedule first: an auction without one can’t be published';

/**
 * The actions to show for an auction, in the order of the menu. An action the viewer lacks the
 * permission for, or that the auction's status rules out, is not in the list; one the viewer
 * may do, but not to this auction yet, is there disabled with the reason.
 *
 * The setup can be changed, published and deleted while the auction is a draft or scheduled;
 * from its publishing on the setup is frozen (`auction-setup-frozen`). A published and a live
 * auction can be cancelled, nothing else can.
 */
export function auctionActions(
  auction: AuctionToActOn,
  viewer: Viewer,
): ActionState<AuctionAction>[] {
  const status = statusNameOf(auction.status);
  const isBeingSetUp = status === 'DRAFT' || status === 'SCHEDULED';
  const actions: ActionState<AuctionAction>[] = [{ action: 'view', enabled: true }];

  if (isBeingSetUp && viewer.canAny(CHANGES_OF_THE_SETUP)) {
    actions.push({ action: 'edit', enabled: true });
  }
  if (status === 'DRAFT' && viewer.can(P.auctions.schedule)) {
    actions.push({ action: 'schedule', enabled: true });
  }
  if (isBeingSetUp && viewer.can(P.auctions.publish)) {
    actions.push(
      status === 'DRAFT'
        ? { action: 'publish', enabled: false, reason: NO_SCHEDULE_YET }
        : { action: 'publish', enabled: true },
    );
  }
  if ((status === 'PUBLISHED' || status === 'LIVE') && viewer.can(P.auctions.cancel)) {
    actions.push({ action: 'cancel', enabled: true });
  }
  if (isBeingSetUp && viewer.can(P.auctions.delete)) {
    actions.push({ action: 'delete', enabled: true });
  }
  return actions;
}

/** The action as the list has it, or undefined when it is not offered. */
export function stateOf(
  actions: readonly ActionState<AuctionAction>[],
  action: AuctionAction,
): ActionState<AuctionAction> | undefined {
  return actions.find((candidate) => candidate.action === action);
}

/** Whether a button outside the menu shows for the action: it is offered, and not disabled. */
export function isOffered(
  actions: readonly ActionState<AuctionAction>[],
  action: AuctionAction,
): boolean {
  return stateOf(actions, action)?.enabled === true;
}
