/**
 * The listings an auction is made of, as the auction screens read them: found by name for the
 * list's filter and for the unit of an auction. The screens of the listings themselves read
 * them with `listings.ts`.
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { dataOf } from '../versioned';
import type { Page } from '../wire';

/** A listing as the list of listings answers it: its name, its categories, its quantity. */
export type AuctionListing = Schemas['ListingVM'];

export interface ListingSearch {
  /** A part of the name, description or a tag, whatever the case. None finds every listing. */
  phrase?: string;
  /** How many to answer, by name. */
  size?: number;
  /**
   * Only listings with stock that no auction holds: what a unit can still take. A unit reserves
   * its quantity in a forward and in a reverse auction alike.
   */
  withFreeStock?: boolean;
}

/** The first listings, by name, whose name, description or tag holds the phrase. */
export async function searchAuctionListings(
  api: Api,
  { phrase = '', size = 20, withFreeStock = false }: ListingSearch = {},
): Promise<Page<AuctionListing>> {
  const typed = phrase.trim();
  const answer = await api.GET('/api/v1/listings', {
    params: {
      query: {
        phrases: typed ? [typed] : undefined,
        available: withFreeStock ? true : undefined,
        page: 0,
        size,
      },
    },
  });
  return dataOf(answer) as Page<AuctionListing>;
}

/** One listing, to name a listing the screen holds only the id of. */
export async function getAuctionListing(api: Api, id: string): Promise<AuctionListing> {
  return dataOf(await api.GET('/api/v1/listings/{id}', { params: { path: { id } } }));
}
