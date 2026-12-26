/** The participants list as one call: its filters, its order and its page. */
import type { ParticipantQuery, ParticipantSortProperty } from '@oxneer/api';
import type { SortingState } from '@tanstack/react-table';

import { toParticipantQuery, type PeopleFilters } from './people-filters';

export const DEFAULT_PAGE_SIZE = 16;
export const PAGE_SIZE_OPTIONS = [DEFAULT_PAGE_SIZE, 32, 64];

/** The order of the list, by one of the two properties the backend sorts participants by. */
export interface PeopleSort {
  property: ParticipantSortProperty;
  descending: boolean;
}

/** The order of a list nobody has sorted. It is the backend's own: by name. */
export const DEFAULT_SORT: PeopleSort = { property: 'name', descending: false };

/** The properties to sort by, in the order the sort menu offers them. */
export const SORT_OPTIONS: readonly { property: ParticipantSortProperty; label: string }[] = [
  { property: 'name', label: 'Name' },
  { property: 'loginName', label: 'Username or email' },
];

/** The one property with a column of its own, whose header sorts by it. The column's id is its name. */
const SORTED_BY_A_HEADER: ParticipantSortProperty = 'name';

/** The order a click on a column header asks for. A header that is switched off leaves the default. */
export function sortOfTable(sorting: SortingState): PeopleSort {
  const first = sorting[0];
  if (!first || first.id !== SORTED_BY_A_HEADER) return DEFAULT_SORT;
  return { property: SORTED_BY_A_HEADER, descending: first.desc };
}

/** The order as the table's headers show it: nothing for an order no header stands for. */
export function tableSortOf(sort: PeopleSort): SortingState {
  if (sort.property !== SORTED_BY_A_HEADER) return [];
  return [{ id: sort.property, desc: sort.descending }];
}

/**
 * `sort=name,desc&sort=loginName,asc`.
 *
 * Every order ends in the login name, which no two participants of an auction share. Without
 * that the backend's pages overlap: two people of one name come on two pages or on none
 * (BF-00-38).
 */
function sortParam(sort: PeopleSort): string[] {
  const first = `${sort.property},${sort.descending ? 'desc' : 'asc'}`;
  return sort.property === 'loginName' ? [first] : [first, 'loginName,asc'];
}

export interface PeopleListRequest {
  filters: PeopleFilters;
  sort: PeopleSort;
  pageIndex: number;
  pageSize: number;
}

export function participantsListQuery({
  filters,
  sort,
  pageIndex,
  pageSize,
}: PeopleListRequest): ParticipantQuery {
  return { ...toParticipantQuery(filters), sort: sortParam(sort), page: pageIndex, size: pageSize };
}
