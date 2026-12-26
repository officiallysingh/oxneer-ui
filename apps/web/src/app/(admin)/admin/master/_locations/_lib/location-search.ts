/** How the lists of all cities and of all areas are asked for: a page, by name, searched by phrases. */

export const LOCATIONS_PAGE_SIZE = 20;

/** The only property both lists sort by. No two pages are told apart by it alone (BF-50-06). */
const BY_NAME = ['name,asc'];

export interface LocationPageQuery {
  phrases?: string[];
  page: number;
  size: number;
  sort: string[];
}

/** The search limits of the backend: more phrases or a longer one is a 400. */
const MAX_PHRASES = 5;
const MAX_PHRASE_LENGTH = 100;

/**
 * Each word is a phrase of its own: the backend finds what holds all of them, "airport pune" as one finds nothing.
 * What is typed beyond the backend's limits is not sent: the list would show an error instead.
 */
export function phrasesOf(typed: string): string[] {
  return typed
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_PHRASES)
    .map((word) => word.slice(0, MAX_PHRASE_LENGTH));
}

export function locationPageQuery(typed: string, pageIndex: number): LocationPageQuery {
  const phrases = phrasesOf(typed);
  return {
    ...(phrases.length > 0 && { phrases }),
    page: pageIndex,
    size: LOCATIONS_PAGE_SIZE,
    sort: BY_NAME,
  };
}
