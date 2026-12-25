/** The order of the auctions list, between the table's headers, the sort menu and the call. */
import type { SortingState } from '@tanstack/react-table';

/**
 * The backend sorts the list by its title and by nothing else; without a sort it answers the
 * latest start first.
 */
export type AuctionsSort = 'latest' | 'title,asc' | 'title,desc';

export const DEFAULT_SORT: AuctionsSort = 'latest';

export const SORT_OPTIONS: readonly { value: AuctionsSort; label: string }[] = [
  { value: 'latest', label: 'Latest start first' },
  { value: 'title,asc', label: 'Title, A to Z' },
  { value: 'title,desc', label: 'Title, Z to A' },
];

/** The id of the column whose header sorts by the title. */
export const TITLE_COLUMN = 'title';

export function isAuctionsSort(value: string): value is AuctionsSort {
  return SORT_OPTIONS.some((option) => option.value === value);
}

export function sortLabel(sort: AuctionsSort): string {
  return SORT_OPTIONS.find((option) => option.value === sort)?.label ?? '';
}

/** The order a click on the title's header asks for. A header switched off leaves the default. */
export function sortOfTable(sorting: SortingState): AuctionsSort {
  const first = sorting[0];
  if (!first || first.id !== TITLE_COLUMN) return DEFAULT_SORT;
  return first.desc ? 'title,desc' : 'title,asc';
}

/** The order as the table's headers show it: none for the latest start first. */
export function tableSortOf(sort: AuctionsSort): SortingState {
  if (sort === DEFAULT_SORT) return [];
  return [{ id: TITLE_COLUMN, desc: sort === 'title,desc' }];
}

/** `sort=title,asc`; no parameter for the backend's own order. */
export function toSortQuery(sort: AuctionsSort): string[] | undefined {
  return sort === DEFAULT_SORT ? undefined : [sort];
}
