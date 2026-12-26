/** How the list of components is asked for: a page, by name, searched by phrases. */
import type { ComponentQuery } from '@oxneer/api';

export const COMPONENTS_PAGE_SIZE = 20;

/** The only property the backend sorts by. A name is a component's own, so the order is whole. */
const BY_NAME = ['name,asc'];

/** Each word is a phrase of its own: the backend finds the components that hold all of them. */
export function componentsQuery(typed: string, pageIndex: number): ComponentQuery {
  const phrases = typed.split(/\s+/).filter(Boolean);
  return {
    ...(phrases.length > 0 && { phrases }),
    page: pageIndex,
    size: COMPONENTS_PAGE_SIZE,
    sort: BY_NAME,
  };
}
