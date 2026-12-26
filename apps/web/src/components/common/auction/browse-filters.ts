/** The filters of the browse grid, and the query they make of `GET /auctions/visible`. */
import type { Auction, AuctionDirection, VisibleAuctionQuery } from '@oxneer/api';

/** Either direction, or one of the two. */
export type DirectionFilter = 'ANY' | AuctionDirection;

export interface BrowseFilters {
  search: string;
  categories: string[];
  subCategories: string[];
  direction: DirectionFilter;
  /** The first and the last day the auction may start on, as `yyyy-MM-dd`; '' when not set. */
  fromDate: string;
  tillDate: string;
}

export const NO_FILTERS: BrowseFilters = {
  search: '',
  categories: [],
  subCategories: [],
  direction: 'ANY',
  fromDate: '',
  tillDate: '',
};

/** The backend takes a phrase of up to 100 characters. */
export const MAX_SEARCH_LENGTH = 100;

export function hasFilters(filters: BrowseFilters): boolean {
  return (
    filters.search.trim() !== '' ||
    filters.categories.length > 0 ||
    filters.subCategories.length > 0 ||
    filters.direction !== 'ANY' ||
    filters.fromDate !== '' ||
    filters.tillDate !== ''
  );
}

/** The first and the last moment of a day on the viewer's own calendar, as instants. */
function startOfDay(date: string): string {
  return new Date(`${date}T00:00:00`).toISOString();
}
function endOfDay(date: string): string {
  return new Date(`${date}T23:59:59.999`).toISOString();
}

function unlessEmpty<T>(list: T[]): T[] | undefined {
  return list.length > 0 ? list : undefined;
}

/** The query of one page of the grid. What is not set is left out. */
export function toVisibleAuctionQuery(
  filters: BrowseFilters,
  page: number,
  size: number,
): VisibleAuctionQuery {
  const search = filters.search.trim();
  return {
    // The words are sent as one phrase: the backend finds a phrase as it is written.
    phrases: search ? [search] : undefined,
    categories: unlessEmpty(filters.categories),
    subCategories: unlessEmpty(filters.subCategories),
    direction: filters.direction === 'ANY' ? undefined : filters.direction,
    fromTime: filters.fromDate ? startOfDay(filters.fromDate) : undefined,
    tillTime: filters.tillDate ? endOfDay(filters.tillDate) : undefined,
    page,
    size,
  };
}

/** The browse grid's state: the filters, the page they give, and how its read stands. */
export interface AuctionBrowse {
  filters: BrowseFilters;
  isFiltered: boolean;
  changeFilters: (change: Partial<BrowseFilters>) => void;
  clearFilters: () => void;
  auctions: Auction[];
  totalRecords: number;
  totalPages: number;
  pageIndex: number;
  setPageIndex: (pageIndex: number) => void;
  /** Nothing of this list was read yet. */
  isLoading: boolean;
  /** The cards shown are another page's or filter's, kept while the one asked for is read. */
  isReadingAnother: boolean;
  /** Why the last read failed. The cards read before, if any, stay. */
  problem: unknown;
  /** Whether cards of an earlier read are there to show, also when the last read failed. */
  hasCardsReadBefore: boolean;
  readAgain: () => void;
}

/** A few of the auctions a caller may see, for a preview beside the grid. */
export interface AuctionPreview {
  auctions: Auction[];
  totalRecords: number;
  isLoading: boolean;
  failed: boolean;
}
