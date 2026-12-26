/** How the list of listings is asked for: a page of the filtered listings, by name. */
import type { ListingQuery } from '@oxneer/api';

import { toListingQuery, type ListingsFilters } from './listings-filters';

export const LISTINGS_PAGE_SIZE = 20;

/** The backend sorts by the name only, which no two listings share. */
const BY_NAME = ['name,asc'];

export function listingsListQuery(filters: ListingsFilters, pageIndex: number): ListingQuery {
  return { ...toListingQuery(filters), page: pageIndex, size: LISTINGS_PAGE_SIZE, sort: BY_NAME };
}

/** The smallest page there is: asked for when only the number of listings is wanted. */
export function listingsCountQuery(filters: ListingsFilters): ListingQuery {
  return { ...toListingQuery(filters), page: 0, size: 1 };
}
