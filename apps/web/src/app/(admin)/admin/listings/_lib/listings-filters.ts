/** The filters of the listings list: what the address keeps, and what the backend is asked. */
import type { ListingQuery } from '@oxneer/api';

/** The search limits of `GET /api/v1/listings`: more phrases or a longer one is a 400. */
export const MAX_PHRASES = 5;
export const MAX_PHRASE_LENGTH = 100;

/** Every listing, those with stock no auction holds, or those without. */
export type StockTabId = 'all' | 'free' | 'none';

export const STOCK_TABS: readonly { id: StockTabId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'free', label: 'With free stock' },
  { id: 'none', label: 'No free stock' },
];

/** Held as ids, so a filtered list survives a reload and can be sent as a link. */
export interface ListingsFilters {
  phrases: string[];
  stock: StockTabId;
  categories: string[];
  subCategories: string[];
}

export const EMPTY_LISTINGS_FILTERS: ListingsFilters = {
  phrases: [],
  stock: 'all',
  categories: [],
  subCategories: [],
};

type ReadableParams = Pick<URLSearchParams, 'get' | 'getAll'>;

function stockOf(value: string | null): StockTabId {
  return value === 'free' || value === 'none' ? value : 'all';
}

/** An address can be written by hand: what the backend would refuse is cut before it is sent. */
function phrasesToSend(written: string[]): string[] {
  return written
    .map((phrase) => phrase.trim().slice(0, MAX_PHRASE_LENGTH))
    .filter(Boolean)
    .slice(0, MAX_PHRASES);
}

export function parseListingsFilters(params: ReadableParams): ListingsFilters {
  return {
    phrases: phrasesToSend(params.getAll('phrases')),
    stock: stockOf(params.get('stock')),
    categories: params.getAll('categories'),
    subCategories: params.getAll('subCategories'),
  };
}

export function listingsFiltersToSearchParams(filters: ListingsFilters): URLSearchParams {
  const params = new URLSearchParams();
  filters.phrases.forEach((phrase) => params.append('phrases', phrase));
  if (filters.stock !== 'all') params.set('stock', filters.stock);
  filters.categories.forEach((id) => params.append('categories', id));
  filters.subCategories.forEach((id) => params.append('subCategories', id));
  return params;
}

const AVAILABLE_OF_TAB: Record<StockTabId, boolean | undefined> = {
  all: undefined,
  free: true,
  none: false,
};

/** The filters as the backend takes them. A filter that is not set is left out. */
export function toListingQuery(filters: ListingsFilters): ListingQuery {
  const available = AVAILABLE_OF_TAB[filters.stock];
  return {
    ...(filters.phrases.length > 0 && { phrases: filters.phrases }),
    ...(available !== undefined && { available }),
    ...(filters.categories.length > 0 && { categories: filters.categories }),
    ...(filters.subCategories.length > 0 && { subCategories: filters.subCategories }),
  };
}

/** Whether anything narrows the list. The tab "All" narrows nothing. */
export function hasAnyFilter(filters: ListingsFilters): boolean {
  return (
    filters.phrases.length > 0 ||
    filters.stock !== 'all' ||
    filters.categories.length > 0 ||
    filters.subCategories.length > 0
  );
}
