/**
 * The auctions a visitor or a participant may see: the list they browse. The backend decides what
 * each caller reads, so one call serves someone who is signed in and someone who is not.
 */
import type { Api } from '../client';
import type { Auction, Schemas, operations } from '../types';
import { dataOf } from '../versioned';
import type { NameOf, Page } from '../wire';

/**
 * The filters and the page of the list one browses. `fromTime` and `tillTime` are on the start
 * time and need an offset. There is no filter by status: the list holds what is published or live.
 */
export type VisibleAuctionQuery = NonNullable<
  operations['get-visible-auctions']['parameters']['query']
>;

/** `'FORWARD' | 'REVERSE'`: the auctioneer sells, or buys. The value of the `direction` filter. */
export type AuctionDirection = NameOf<Auction['direction']>;

/**
 * The caller's own invitation to an auction, on the visible views only. It is there for a
 * signed-in caller whose invitation stands: INVITED (a private auction's, not answered yet, with
 * `expiresAt`), ACCEPTED, ANNOUNCED (told about a public auction, not joined) and NA (takes part
 * in a public auction). Left out for everyone else.
 */
export type OwnInvitation = Schemas['MyInvitationVM'];
export type OwnInvitationStatus = NameOf<NonNullable<OwnInvitation['status']>>;

/**
 * A page of the auctions the caller may see: public ones that are published or live, and for a
 * signed-in caller also the private ones they hold an invitation to, each with `myInvitation`.
 * An item carries its unit (and so its opening price) and, once it is live, its round. The
 * latest start comes first.
 */
export async function listVisibleAuctions(
  api: Api,
  query: VisibleAuctionQuery = {},
): Promise<Page<Auction>> {
  return dataOf(await api.GET('/api/v1/auctions/visible', { params: { query } }));
}

/**
 * The address of a listing's picture, relative to the API, to use as an image's source: the
 * picture the listing chose, else the first uploaded for it. Anyone may read it. It answers 404
 * for a listing without a picture, so whoever shows it needs something to show in its place.
 */
export function pictureAddressOfListing(listingId: string): string {
  return `/api/v1/listings/${listingId}/thumbnail/content`;
}
