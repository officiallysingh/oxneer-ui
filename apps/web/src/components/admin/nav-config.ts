import type { ElementType } from 'react';
import {
  Users,
  ShieldCheck,
  KeyRound,
  Tag,
  MapPin,
  Building2,
  MapPinned,
  Landmark,
  Puzzle,
  Database,
  FileText,
  List,
  Gavel,
} from 'lucide-react';

import { canOpenArea, heldInArea, type AdminArea, type Viewer } from '@/lib/permissions';

// ── Nav structure ─────────────────────────────────────────────────────────────

export interface NavSubItem {
  href: string;
  label: string;
  description: string;
  icon?: ElementType;
  /** Whose permissions open the entry: see AREA_OPENED_BY. */
  area: AdminArea;
}

export interface NavItem {
  href?: string;
  label: string;
  icon: ElementType;
  description: string;
  /** Whose permissions open the entry: see AREA_OPENED_BY. An item with sub-items has none. */
  area?: AdminArea;
  subItems?: NavSubItem[];
}

export interface NavGroup {
  kind: 'group';
  label: string;
  items: NavItem[];
}

export interface NavFlat {
  kind: 'flat';
  href: string;
  label: string;
  icon: ElementType;
  description: string;
  area: AdminArea;
}

export type NavEntry = NavGroup | NavFlat;

export interface FlatNavItem {
  href: string;
  label: string;
  description: string;
  icon: ElementType;
  area?: AdminArea;
}

export interface SubRouteTitle {
  match: RegExp;
  label: string;
  description: string;
}

// ── Nav data ──────────────────────────────────────────────────────────────────

export const navEntries: NavEntry[] = [
  {
    kind: 'group',
    label: 'User Management',
    items: [
      {
        href: '/admin/users',
        label: 'Users',
        icon: Users,
        description: 'Manage accounts',
        area: 'users',
      },
      {
        href: '/admin/roles',
        label: 'Roles',
        icon: ShieldCheck,
        description: 'Access roles',
        area: 'roles',
      },
      {
        href: '/admin/permissions',
        label: 'Permissions',
        icon: KeyRound,
        description: 'Access rights',
        area: 'permissions',
      },
    ],
  },
  {
    kind: 'group',
    label: 'Master Data',
    items: [
      {
        href: '/admin/master/categories',
        label: 'Categories',
        icon: Tag,
        description: 'Item categories',
        area: 'categories',
      },
      {
        href: '/admin/master/states',
        label: 'States',
        icon: MapPin,
        description: 'States, cities & areas',
        area: 'locations',
      },
      {
        href: '/admin/master/cities',
        label: 'Cities',
        icon: Building2,
        description: 'All cities',
        area: 'locations',
      },
      {
        href: '/admin/master/areas',
        label: 'Areas',
        icon: MapPinned,
        description: 'All areas',
        area: 'locations',
      },
      {
        href: '/admin/master/banks',
        label: 'Banks',
        icon: Landmark,
        description: 'Bank accounts',
        area: 'banks',
      },
    ],
  },
  {
    kind: 'group',
    label: 'Templates',
    items: [
      {
        href: '/admin/metadata/components',
        label: 'Components',
        icon: Puzzle,
        description: 'Reusable property groups',
        area: 'components',
      },
      {
        href: '/admin/metadata/listing-catalogs',
        label: 'Listing Catalogs',
        icon: Database,
        description: 'Listing property templates',
        area: 'managedTypes',
      },
      {
        href: '/admin/metadata/custom-forms',
        label: 'Custom Forms',
        icon: FileText,
        description: 'Auction workflow step form templates',
        area: 'managedTypes',
      },
    ],
  },
  // ── Flat items ──────────────────────────────────────────────────────────────
  {
    kind: 'flat',
    href: '/admin/listings',
    label: 'Listings',
    icon: List,
    description: 'Auction listings',
    area: 'listings',
  },
  {
    kind: 'flat',
    href: '/admin/auctions',
    label: 'Auctions',
    icon: Gavel,
    description: 'Manage auctions',
    area: 'auctions',
  },
];

// ── Flat list for topbar label lookup ─────────────────────────────────────────
export const allNavItems: FlatNavItem[] = [
  ...navEntries.flatMap((entry) => {
    if (entry.kind === 'flat') {
      return [
        {
          href: entry.href,
          label: entry.label,
          description: entry.description,
          icon: entry.icon,
          area: entry.area,
        },
      ];
    }
    return entry.items.flatMap((item) =>
      item.subItems
        ? item.subItems.map((sub) => ({
            href: sub.href,
            label: sub.label,
            description: sub.description,
            icon: sub.icon ?? item.icon,
            area: sub.area,
          }))
        : [
            {
              href: item.href ?? '',
              label: item.label,
              description: item.description,
              icon: item.icon,
              area: item.area,
            },
          ],
    );
  }),
];

// ── Sub-route title overrides ─────────────────────────────────────────────────
export const subRouteTitles: SubRouteTitle[] = [
  {
    match: /\/admin\/master\/states$/,
    label: 'States',
    description: 'Manage states, cities & areas',
  },
  {
    match: /\/admin\/master\/categories\/new$/,
    label: 'Add category',
    description: 'Create a new category',
  },
  // Before the category's own edit, whose pattern it fits too.
  {
    match: /\/admin\/master\/categories\/.+\/subcategories\/.+\/edit$/,
    label: 'Edit sub-category',
    description: 'Update sub-category details',
  },
  {
    match: /\/admin\/master\/categories\/.+\/edit$/,
    label: 'Edit category',
    description: 'Update category details',
  },
  {
    match: /\/admin\/master\/categories\/.+\/subcategories\/new$/,
    label: 'Add sub-category',
    description: 'Create a new sub-category',
  },
  { match: /\/admin\/users\/new$/, label: 'Add user', description: 'Create a new user account' },
  { match: /\/admin\/users\/.+\/edit$/, label: 'Edit user', description: 'Update user details' },
  { match: /\/admin\/users\/.+\/view$/, label: 'View user', description: 'User account details' },
  { match: /\/admin\/listings\/new$/, label: 'New listing', description: 'Create a new listing' },
  {
    match: /\/admin\/listings\/.+\/edit$/,
    label: 'Edit listing',
    description: 'Update listing details',
  },
  {
    match: /\/admin\/metadata\/listing-catalogs\/new$/,
    label: 'New listing catalog',
    description: 'Create a listing catalog template',
  },
  {
    match: /\/admin\/metadata\/listing-catalogs\/.+\/edit$/,
    label: 'Edit listing catalog',
    description: 'Update listing catalog template',
  },
  {
    match: /\/admin\/metadata\/custom-forms\/new$/,
    label: 'New custom form',
    description: 'Create a custom form template',
  },
  {
    match: /\/admin\/metadata\/custom-forms\/.+\/edit$/,
    label: 'Edit custom form',
    description: 'Update custom form template',
  },
  {
    match: /\/admin\/metadata\/components\/new$/,
    label: 'New component',
    description: 'Create a reusable property group',
  },
  {
    match: /\/admin\/metadata\/components\/.+\/edit$/,
    label: 'Edit component',
    description: 'Update component definition',
  },
  { match: /\/admin\/auctions\/new$/, label: 'New auction', description: 'Create a new auction' },
  {
    match: /\/admin\/auctions\/.+\/edit$/,
    label: 'Edit auction',
    description: 'Update auction details',
  },
  {
    match: /\/admin\/auctions\/.+\/view$/,
    label: 'View auction',
    description: 'Auction details & policy workflow',
  },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

export function groupHasActive(group: NavGroup, pathname: string): boolean {
  return group.items.some((item) =>
    item.subItems
      ? item.subItems.some((sub) => pathname.startsWith(sub.href))
      : item.href
        ? pathname.startsWith(item.href)
        : false,
  );
}

/** Whether the address is the entry's page or a page below it. */
function isAtOrBelow(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** The entry an address belongs to, or null for an address no entry covers (`/admin` itself). */
export function navItemOfPath(pathname: string): FlatNavItem | null {
  return allNavItems.find((item) => item.href && isAtOrBelow(pathname, item.href)) ?? null;
}

function mayOpen(viewer: Viewer, entry: { area?: AdminArea }): boolean {
  return entry.area !== undefined && canOpenArea(viewer, entry.area);
}

function itemFor(viewer: Viewer, item: NavItem): NavItem | null {
  if (!item.subItems) return mayOpen(viewer, item) ? item : null;
  const subItems = item.subItems.filter((sub) => mayOpen(viewer, sub));
  return subItems.length > 0 ? { ...item, subItems } : null;
}

/** The navigation as this viewer sees it: the entries they may open, and no empty group. */
export function navEntriesFor(viewer: Viewer, entries: NavEntry[] = navEntries): NavEntry[] {
  return entries.flatMap((entry): NavEntry[] => {
    if (entry.kind === 'flat') return mayOpen(viewer, entry) ? [entry] : [];
    const items = entry.items.flatMap((item) => itemFor(viewer, item) ?? []);
    return items.length > 0 ? [{ ...entry, items }] : [];
  });
}

/**
 * The page of the admin a person starts on, or null when they may open none.
 *
 * It is the area they hold the most of, since that is where their work is: an auctioneer may
 * read the users, the roles and the listings, and starts at the auctions all the same. Of two
 * areas held alike the earlier entry counts. Someone who holds everything starts at the first.
 */
export function startNavItemFor(viewer: Viewer): FlatNavItem | null {
  const open = allNavItems.filter((item) => item.href && mayOpen(viewer, item));
  if (viewer.canGiveAccess) return open[0] ?? null;

  const heldAt = (item: FlatNavItem) => (item.area ? heldInArea(viewer, item.area) : 0);
  let start: FlatNavItem | null = null;
  for (const item of open) {
    if (!start || heldAt(item) > heldAt(start)) start = item;
  }
  return start;
}

export function resolveTitle(pathname: string): { label: string; description: string } {
  const sub = subRouteTitles.find((r) => r.match.test(pathname));
  if (sub) return { label: sub.label, description: sub.description };
  const active = allNavItems.find((l) => l.href && pathname.startsWith(l.href));
  if (active) return { label: active.label, description: active.description };
  return { label: 'Admin Portal', description: 'Dashboard' };
}
