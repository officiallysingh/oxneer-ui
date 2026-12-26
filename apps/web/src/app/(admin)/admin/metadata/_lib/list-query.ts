/** How a list of templates (components, catalogues, forms) is asked for: a page, by name, searched by phrases. */

export const TEMPLATES_PAGE_SIZE = 20;

/** The only property the backend sorts by. No two templates of a kind share a name, so the order is whole. */
export const BY_NAME = ['name,asc'];

/** The search limits of the backend: more phrases or a longer one is a 400. */
const MAX_PHRASES = 5;
const MAX_PHRASE_LENGTH = 100;

/**
 * Each word is a phrase of its own: the backend finds the templates that hold all of them.
 * What is typed beyond the backend's limits is not sent: the list would show an error instead.
 */
export function phrasesOf(typed: string): string[] {
  return typed
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_PHRASES)
    .map((word) => word.slice(0, MAX_PHRASE_LENGTH));
}

/** The page of a searched list, in the backend's parameters. */
export function pageQueryOf(typed: string, pageIndex: number) {
  const phrases = phrasesOf(typed);
  return {
    ...(phrases.length > 0 && { phrases }),
    page: pageIndex,
    size: TEMPLATES_PAGE_SIZE,
    sort: BY_NAME,
  };
}
