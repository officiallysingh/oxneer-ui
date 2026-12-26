/** What the screen offers to do to a listing, by who is looking: the feature's table of actions. */
import type { Listing } from '@oxneer/api';

import { P, type ActionState, type Viewer } from '@/lib/permissions';

import { heldOf } from './stock';

export const LISTINGS = '/admin/listings';

export const listingHref = {
  list: LISTINGS,
  new: `${LISTINGS}/new`,
  view: (id: string) => `${LISTINGS}/${id}/view`,
  edit: (id: string) => `${LISTINGS}/${id}/edit`,
};

/** The list, as the form pages name the way back to it. */
export const LISTINGS_LIST = { href: LISTINGS, label: 'Listings' };

export type ListingAction = 'edit' | 'delete';

/** Said wherever a listing an auction was published with is shown. */
export const USED_BY_PUBLISHED_AUCTION = 'Used by a published auction';

export const READ_ONLY_REASON =
  'An auction that uses this listing was published. The listing can no longer be changed or deleted, also when that auction is cancelled or fails.';

export function mayAddListing(viewer: Viewer): boolean {
  return viewer.can(P.listings.create);
}

type StateOf = Pick<Listing, 'editable' | 'quantity'>;

/**
 * The actions on a listing, in the order of its buttons. An action the viewer may not do is left
 * out; one they may do, but not to this listing, is disabled with the reason.
 */
export function listingActions(viewer: Viewer, listing: StateOf): ActionState<ListingAction>[] {
  const actions: ActionState<ListingAction>[] = [];
  if (viewer.can(P.listings.update)) actions.push(editOf(listing));
  if (viewer.can(P.listings.delete)) actions.push(deleteOf(listing));
  return actions;
}

function editOf(listing: StateOf): ActionState<ListingAction> {
  if (listing.editable) return { action: 'edit', enabled: true };
  return {
    action: 'edit',
    enabled: false,
    reason: `${USED_BY_PUBLISHED_AUCTION}: it can no longer be changed`,
  };
}

function deleteOf(listing: StateOf): ActionState<ListingAction> {
  if (!listing.editable) {
    return {
      action: 'delete',
      enabled: false,
      reason: `${USED_BY_PUBLISHED_AUCTION}: it can no longer be deleted`,
    };
  }
  // A draft holds stock too. The backend refuses the delete with `listing-used-by-auction`.
  if (heldOf(listing.quantity, 'reserved') > 0) {
    return {
      action: 'delete',
      enabled: false,
      reason: 'An auction holds stock of this listing. Take it out of the auction first.',
    };
  }
  return { action: 'delete', enabled: true };
}

/** The state of one action, or undefined when the viewer is not offered it. */
export function stateOf(
  actions: readonly ActionState<ListingAction>[],
  action: ListingAction,
): ActionState<ListingAction> | undefined {
  return actions.find((candidate) => candidate.action === action);
}
