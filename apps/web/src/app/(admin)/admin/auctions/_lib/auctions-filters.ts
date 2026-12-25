import type { AuctionQuery, AuctionStatusName } from '@oxneer/api';

import type { SegmentOption } from '@/components/common/admin/SegmentedControl';
import { formatDateTime } from '@/components/common/admin/format';

/** Search limits enforced by GET /api/v1/auctions. */
export const MAX_PHRASES = 5;
export const MAX_PHRASE_LENGTH = 100;

export type AccessFilter = 'any' | 'PUBLIC' | 'PRIVATE';
export type DirectionFilter = 'any' | 'FORWARD' | 'REVERSE';

export type StatusTabId = 'all' | 'draft' | 'upcoming' | 'live' | 'closed' | 'awarded' | 'ended';

interface StatusTab {
  id: StatusTabId;
  label: string;
  /** The backend's statuses the tab shows; none for "All". */
  statuses: readonly AuctionStatusName[];
}

/**
 * The tabs above the list, as the design brief names them ("Useful tabs"), in the order an
 * auction goes through its statuses. Each of the ten statuses is under one tab. What is not
 * published yet is a draft to the auctioneer, scheduled or not. CLOSED and AWARDED are named by
 * what they ask for: a closed auction waits for the decision on its award, an awarded one for
 * the winner's steps. The four endings share a tab. The badge of each row tells apart what a
 * tab holds together.
 */
export const STATUS_TABS: readonly StatusTab[] = [
  { id: 'all', label: 'All', statuses: [] },
  { id: 'draft', label: 'Drafts', statuses: ['DRAFT', 'SCHEDULED'] },
  { id: 'upcoming', label: 'Upcoming', statuses: ['PUBLISHED'] },
  { id: 'live', label: 'Live', statuses: ['LIVE'] },
  { id: 'closed', label: 'Waiting for my decision', statuses: ['CLOSED'] },
  { id: 'awarded', label: 'Needs settling', statuses: ['AWARDED'] },
  { id: 'ended', label: 'Ended', statuses: ['SETTLED', 'FAILED', 'UNFULFILLED', 'CANCELLED'] },
];

export interface AuctionsFilters {
  phrases: string[];
  status: StatusTabId;
  categories: string[];
  subCategories: string[];
  /** Ids of listings: the auctions whose unit holds any of them. */
  listings: string[];
  accessibility: AccessFilter;
  direction: DirectionFilter;
  /** Start-time range as picker values ("yyyy-MM-ddTHH:mm", local time); '' when unset. */
  fromTime: string;
  tillTime: string;
}

export const EMPTY_FILTERS: AuctionsFilters = {
  phrases: [],
  status: 'all',
  categories: [],
  subCategories: [],
  listings: [],
  accessibility: 'any',
  direction: 'any',
  fromTime: '',
  tillTime: '',
};

export const ACCESS_OPTIONS: readonly SegmentOption<AccessFilter>[] = [
  { value: 'any', label: 'Any' },
  { value: 'PUBLIC', label: 'Public' },
  { value: 'PRIVATE', label: 'Private' },
];

export const DIRECTION_OPTIONS: readonly SegmentOption<DirectionFilter>[] = [
  { value: 'any', label: 'Any' },
  { value: 'FORWARD', label: 'Forward' },
  { value: 'REVERSE', label: 'Reverse' },
];

/** How many of the "More filters" are set: access, direction and the start-time range. */
export function moreFiltersCount(filters: AuctionsFilters): number {
  return [
    filters.accessibility !== 'any',
    filters.direction !== 'any',
    !!(filters.fromTime || filters.tillTime),
  ].filter(Boolean).length;
}

export function hasAnyFilter(filters: AuctionsFilters): boolean {
  return (
    filters.phrases.length > 0 ||
    filters.status !== 'all' ||
    filters.categories.length > 0 ||
    filters.subCategories.length > 0 ||
    filters.listings.length > 0 ||
    moreFiltersCount(filters) > 0
  );
}

function optionLabel<T extends string>(options: readonly SegmentOption<T>[], value: T): string {
  return options.find((o) => o.value === value)?.label ?? value;
}

export function accessLabel(value: AccessFilter): string {
  return optionLabel(ACCESS_OPTIONS, value);
}

export function directionLabel(value: DirectionFilter): string {
  return optionLabel(DIRECTION_OPTIONS, value);
}

const RANGE_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
};

/** "Starts: 12 Nov, 10:00 am – 20 Nov, 06:00 pm", or one-sided ("Starts after …"). */
export function scheduleRangeLabel(fromTime: string, tillTime: string): string {
  const from = fromTime && formatDateTime(fromTime, RANGE_DATE_FORMAT);
  const till = tillTime && formatDateTime(tillTime, RANGE_DATE_FORMAT);
  if (from && till) return `Starts: ${from} – ${till}`;
  if (from) return `Starts after ${from}`;
  if (till) return `Starts before ${till}`;
  return '';
}

export {
  categoryOptions,
  subCategoryOptions,
  pruneSubCategories,
} from '@/components/common/category-options';

function statusTabOf(value: string | null): StatusTabId {
  return STATUS_TABS.find((t) => t.id === value)?.id ?? 'all';
}

function accessOf(value: string | null): AccessFilter {
  return value === 'PUBLIC' || value === 'PRIVATE' ? value : 'any';
}

function directionOf(value: string | null): DirectionFilter {
  return value === 'FORWARD' || value === 'REVERSE' ? value : 'any';
}

/** An id as the backend takes one. One malformed id in a link would refuse the whole list. */
function isId(value: string): boolean {
  return /^[0-9a-f]{24}$/.test(value);
}

/** URL query → filters. Keys match the API's so links stay readable and stable. */
export function parseFilters(params: URLSearchParams): AuctionsFilters {
  return {
    phrases: params.getAll('phrases').slice(0, MAX_PHRASES),
    status: statusTabOf(params.get('status')),
    categories: params.getAll('categories'),
    subCategories: params.getAll('subCategories'),
    listings: params.getAll('listings').filter(isId),
    accessibility: accessOf(params.get('accessibility')),
    direction: directionOf(params.get('direction')),
    fromTime: params.get('fromTime') ?? '',
    tillTime: params.get('tillTime') ?? '',
  };
}

export function filtersToSearchParams(filters: AuctionsFilters): URLSearchParams {
  const params = new URLSearchParams();
  filters.phrases.forEach((p) => params.append('phrases', p));
  if (filters.status !== 'all') params.set('status', filters.status);
  filters.categories.forEach((c) => params.append('categories', c));
  filters.subCategories.forEach((s) => params.append('subCategories', s));
  filters.listings.forEach((id) => params.append('listings', id));
  if (filters.accessibility !== 'any') params.set('accessibility', filters.accessibility);
  if (filters.direction !== 'any') params.set('direction', filters.direction);
  if (filters.fromTime) params.set('fromTime', filters.fromTime);
  if (filters.tillTime) params.set('tillTime', filters.tillTime);
  return params;
}

/** A picker value ("yyyy-MM-ddTHH:mm", local) as an ISO instant; undefined when unset or invalid. */
export function localToIso(localValue: string): string | undefined {
  if (!localValue) return undefined;
  const date = new Date(localValue);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function statusesOf(tab: StatusTabId): AuctionStatusName[] {
  return [...(STATUS_TABS.find((t) => t.id === tab)?.statuses ?? [])];
}

/** A filter that is not set is left out, so that one list is one query whatever set it. */
function unlessEmpty<Value>(values: readonly Value[]): Value[] | undefined {
  return values.length > 0 ? [...values] : undefined;
}

/** The filters as `GET /auctions` takes them, without the page. */
export function toAuctionQuery(filters: AuctionsFilters): AuctionQuery {
  return {
    phrases: unlessEmpty(filters.phrases),
    statuses: unlessEmpty(statusesOf(filters.status)),
    categories: unlessEmpty(filters.categories),
    subCategories: unlessEmpty(filters.subCategories),
    listings: unlessEmpty(filters.listings),
    accessibility: filters.accessibility === 'any' ? undefined : filters.accessibility,
    direction: filters.direction === 'any' ? undefined : filters.direction,
    fromTime: localToIso(filters.fromTime),
    tillTime: localToIso(filters.tillTime),
  };
}
