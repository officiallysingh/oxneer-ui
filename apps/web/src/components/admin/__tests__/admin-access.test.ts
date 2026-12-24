import type { SessionInfo } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { MapPin } from 'lucide-react';

import { P, viewerOf } from '@/lib/permissions';

import { adminAccess } from '../admin-access';
import {
  allNavItems,
  firstNavItemFor,
  navEntries,
  navEntriesFor,
  navItemOfPath,
  type NavEntry,
} from '../nav-config';

/** A user with the role `auctions.admin`, a self-registered participant, and the seed admin. */
const auctioneer = recordedAnswer('020-me-auctioneer.json').body as SessionInfo;
const participant = recordedAnswer('181-me-participant.json').body as SessionInfo;
const superadmin: SessionInfo = { ...auctioneer, permissions: ['platform.superadmin'] };
const withPermissions = (...permissions: string[]): SessionInfo => ({
  ...participant,
  permissions,
});

function labelsOf(entries: NavEntry[]): string[] {
  return entries.flatMap((entry) =>
    entry.kind === 'flat' ? [entry.label] : entry.items.map((item) => item.label),
  );
}

describe('the navigation', () => {
  test('every entry names the area whose permissions open it', () => {
    expect(allNavItems.filter((item) => item.area === undefined)).toEqual([]);
  });

  test('the superadmin sees all of it', () => {
    expect(navEntriesFor(viewerOf(superadmin))).toEqual(navEntries);
  });

  test('an auctioneer sees Auctions, and no Users entry', () => {
    expect(labelsOf(navEntriesFor(viewerOf(auctioneer)))).toEqual(['Auctions']);
  });

  test('a group with nothing to open is left out, a group with something keeps only that', () => {
    const banksAndListings = viewerOf(withPermissions(P.banks.read, P.listings.create));
    const entries = navEntriesFor(banksAndListings);

    expect(entries.map((entry) => entry.label)).toEqual(['Master Data', 'Listings']);
    expect(labelsOf(entries)).toEqual(['Banks', 'Listings']);
  });

  test('one area can have several entries', () => {
    const locations = viewerOf(withPermissions(P.locations.read));

    expect(labelsOf(navEntriesFor(locations))).toEqual(['States', 'Cities', 'Areas']);
  });

  test('an entry with sub-entries keeps those the viewer may open, and goes when none is left', () => {
    const places: NavEntry[] = [
      {
        kind: 'group',
        label: 'Master Data',
        items: [
          {
            label: 'Places',
            icon: MapPin,
            description: 'Where things are',
            subItems: [
              { href: '/admin/master/states', label: 'States', description: '', area: 'locations' },
              { href: '/admin/master/banks', label: 'Banks', description: '', area: 'banks' },
            ],
          },
        ],
      },
    ];
    const subLabels = (entries: NavEntry[]) =>
      entries
        .flatMap((entry) =>
          entry.kind === 'group' ? entry.items.flatMap((item) => item.subItems ?? []) : [],
        )
        .map((sub) => sub.label);

    expect(subLabels(navEntriesFor(viewerOf(withPermissions(P.banks.read)), places))).toEqual([
      'Banks',
    ]);
    expect(navEntriesFor(viewerOf(auctioneer), places)).toEqual([]);
  });

  test('a participant sees none of it', () => {
    expect(navEntriesFor(viewerOf(participant))).toEqual([]);
  });
});

describe('navItemOfPath', () => {
  test('finds the entry of a page and of the pages below it', () => {
    expect(navItemOfPath('/admin/users')?.label).toBe('Users');
    expect(navItemOfPath('/admin/users/u1/edit')?.label).toBe('Users');
    expect(navItemOfPath('/admin/master/categories/c1/subcategories/new')?.label).toBe(
      'Categories',
    );
  });

  test('does not take an address that only begins like an entry', () => {
    expect(navItemOfPath('/admin/users-archive')).toBeNull();
  });

  test('has no entry for the admin’s own address', () => {
    expect(navItemOfPath('/admin')).toBeNull();
  });
});

describe('firstNavItemFor', () => {
  test('is the first entry the viewer may open', () => {
    expect(firstNavItemFor(viewerOf(superadmin))?.href).toBe('/admin/users');
    expect(firstNavItemFor(viewerOf(auctioneer))?.href).toBe('/admin/auctions');
    expect(firstNavItemFor(viewerOf(participant))).toBeNull();
  });
});

describe('adminAccess', () => {
  test('the admin has nothing for a participant, at any address', () => {
    expect(adminAccess(viewerOf(participant), '/admin')).toEqual({ kind: 'none' });
    expect(adminAccess(viewerOf(participant), '/admin/auctions')).toEqual({ kind: 'none' });
    expect(adminAccess(viewerOf(null), '/admin/auctions')).toEqual({ kind: 'none' });
  });

  test('an auctioneer opens the auctions and the pages below them', () => {
    const viewer = viewerOf(auctioneer);

    expect(adminAccess(viewer, '/admin/auctions')).toEqual({ kind: 'open' });
    expect(adminAccess(viewer, '/admin/auctions/a1/view')).toEqual({ kind: 'open' });
  });

  test('an auctioneer has no access to the users, and is shown the way to the auctions', () => {
    const access = adminAccess(viewerOf(auctioneer), '/admin/users/new');

    expect(access).toMatchObject({
      kind: 'no-access',
      page: { label: 'Users' },
      goTo: { href: '/admin/auctions', label: 'Auctions' },
    });
  });

  test('the admin’s own address is open to everyone who may enter', () => {
    expect(adminAccess(viewerOf(auctioneer), '/admin')).toEqual({ kind: 'open' });
  });

  test('the superadmin opens every page', () => {
    const viewer = viewerOf(superadmin);
    const refused = allNavItems.filter((item) => adminAccess(viewer, item.href).kind !== 'open');

    expect(refused).toEqual([]);
  });
});
