/** The users list as one call: its filters, its order and its page. */
import type { Page, User, UserQuery, UserSortProperty } from '@oxneer/api';
import type { SortingState } from '@tanstack/react-table';

import { toUserQuery, type UsersFilters } from './users-filters';

export const DEFAULT_PAGE_SIZE = 16;
export const PAGE_SIZE_OPTIONS = [DEFAULT_PAGE_SIZE, 32, 64];

/** The order of the list, by one of the four properties the backend sorts users by. */
export interface UsersSort {
  property: UserSortProperty;
  descending: boolean;
}

/** The order of a list nobody has sorted. It is the backend's own: by first and last name. */
export const DEFAULT_SORT: UsersSort = { property: 'firstName', descending: false };

/** The properties to sort by, in the order the sort menu offers them. */
export const SORT_OPTIONS: readonly { property: UserSortProperty; label: string }[] = [
  { property: 'username', label: 'Username' },
  { property: 'firstName', label: 'First name' },
  { property: 'lastName', label: 'Last name' },
  { property: 'emailId', label: 'Email' },
];

/**
 * The properties that have a column of their own, whose header sorts by them. The column's id
 * is the property's name. The other two are reached through the sort menu only.
 */
const SORTED_BY_A_HEADER: readonly string[] = ['username', 'emailId'];

function isSortProperty(id: string): id is UserSortProperty {
  return SORT_OPTIONS.some((option) => option.property === id);
}

/** The order a click on a column header asks for. A header that is switched off leaves the default. */
export function sortOfTable(sorting: SortingState): UsersSort {
  const first = sorting[0];
  if (!first || !isSortProperty(first.id)) return DEFAULT_SORT;
  return { property: first.id, descending: first.desc };
}

/** The order as the table's headers show it: nothing for an order no header stands for. */
export function tableSortOf(sort: UsersSort): SortingState {
  if (!SORTED_BY_A_HEADER.includes(sort.property)) return [];
  return [{ id: sort.property, desc: sort.descending }];
}

/** What orders the users who are equal in the property sorted by: people of one first name by their last name. */
const THEN_BY: Record<UserSortProperty, readonly UserSortProperty[]> = {
  username: [],
  emailId: [],
  firstName: ['lastName', 'username'],
  lastName: ['firstName', 'username'],
};

/**
 * `sort=firstName,desc&sort=lastName,asc&sort=username,asc`.
 *
 * Every order ends in a property no two users share. Without that the backend's pages overlap:
 * users equal in the sort property come on two pages or on none (BF-00-38). The username at the
 * end can go when the backend breaks such ties itself.
 */
function sortParam(sort: UsersSort): string[] {
  const first = `${sort.property},${sort.descending ? 'desc' : 'asc'}`;
  return [first, ...THEN_BY[sort.property].map((property) => `${property},asc`)];
}

export interface UsersListRequest {
  filters: UsersFilters;
  sort: UsersSort;
  pageIndex: number;
  pageSize: number;
}

export function usersListQuery({
  filters,
  sort,
  pageIndex,
  pageSize,
}: UsersListRequest): UserQuery {
  return { ...toUserQuery(filters), sort: sortParam(sort), page: pageIndex, size: pageSize };
}

/** The last page that holds users; the first one when there are none. */
export function lastPageOf(page: Page<User>): number {
  return Math.max(0, page.page.totalPages - 1);
}

/**
 * Whether the page asked for is behind the end of the list. The backend answers such a page
 * empty; it happens when the last users of the last page are deleted while it is shown.
 */
export function isBeyondLastPage(page: Page<User>, pageIndex: number): boolean {
  return page.content.length === 0 && pageIndex > lastPageOf(page);
}
