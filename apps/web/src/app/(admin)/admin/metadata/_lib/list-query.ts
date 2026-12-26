/** How a list of templates (components, catalogues, forms) is asked for: a page, by name, searched by phrases. */

export const TEMPLATES_PAGE_SIZE = 20;

/** The only property the backend sorts by. No two templates of a kind share a name, so the order is whole. */
export const BY_NAME = ['name,asc'];

/** Each word is a phrase of its own: the backend finds the templates that hold all of them. */
export function phrasesOf(typed: string): string[] {
  return typed.split(/\s+/).filter(Boolean);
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
