import { canEnterAdmin, canOpenArea, type Viewer } from '@/lib/permissions';

import { navItemOfPath, startNavItemFor, type FlatNavItem } from './nav-config';

/** What the admin shows a signed-in person at an address. */
export type AdminAccess =
  | { kind: 'open' }
  /** The admin has nothing for this person: they are sent away. */
  | { kind: 'none' }
  /** They may enter the admin, but not this page. `goTo` is a page they may open. */
  | { kind: 'no-access'; page: FlatNavItem; goTo: FlatNavItem | null };

/**
 * The backend stays the authority: a page that is open here can still be refused there, and a
 * screen checks the permission of each of its own actions.
 */
export function adminAccess(viewer: Viewer, pathname: string): AdminAccess {
  if (!canEnterAdmin(viewer)) return { kind: 'none' };

  const page = navItemOfPath(pathname);
  if (!page?.area || canOpenArea(viewer, page.area)) return { kind: 'open' };

  return { kind: 'no-access', page, goTo: startNavItemFor(viewer) };
}
