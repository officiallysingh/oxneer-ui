import type { ListingStock } from '@oxneer/api';

import { P, type Permission, type Viewer } from '@/lib/permissions';

import { listingActions, mayAddListing, stateOf } from '../listing-actions';
import { heldLine, heldOf, totalOf } from '../stock';

const viewerWith = (...held: Permission[]) =>
  ({ can: (permission: Permission) => held.includes(permission) }) as Viewer;

const stock = (held: Partial<ListingStock> = {}): ListingStock => ({
  available: 4,
  reserved: {},
  allocated: {},
  settled: {},
  ...held,
});

const free = { editable: true, quantity: stock() };
const reserved = { editable: true, quantity: stock({ available: 2, reserved: { a1: 2 } }) };
const published = { editable: false, quantity: stock({ available: 3, settled: { a1: 1 } }) };

describe('the actions on a listing', () => {
  test('who may only read is offered nothing', () => {
    const reader = viewerWith(P.listings.read);

    expect(mayAddListing(reader)).toBe(false);
    expect(listingActions(reader, free)).toEqual([]);
  });

  test('an auctioneer, who may change listings, is offered the edit and no delete', () => {
    const auctioneer = viewerWith(P.listings.read, P.listings.update);

    expect(listingActions(auctioneer, free)).toEqual([{ action: 'edit', enabled: true }]);
    expect(mayAddListing(auctioneer)).toBe(false);
  });

  test('a listing an auction was published with is neither changed nor deleted, and says why', () => {
    const actions = listingActions(viewerWith(P.listings.update, P.listings.delete), published);

    expect(stateOf(actions, 'edit')).toEqual({
      action: 'edit',
      enabled: false,
      reason: 'Used by a published auction: it can no longer be changed',
    });
    expect(stateOf(actions, 'delete')).toMatchObject({
      enabled: false,
      reason: 'Used by a published auction: it can no longer be deleted',
    });
  });

  test('a listing whose stock an auction holds is changed, and not deleted', () => {
    const actions = listingActions(viewerWith(P.listings.update, P.listings.delete), reserved);

    expect(stateOf(actions, 'edit')).toEqual({ action: 'edit', enabled: true });
    expect(stateOf(actions, 'delete')).toMatchObject({
      enabled: false,
      reason: 'An auction holds stock of this listing. Take it out of the auction first.',
    });
  });

  test('a listing no auction holds is deleted by who may delete', () => {
    expect(listingActions(viewerWith(P.listings.delete), free)).toEqual([
      { action: 'delete', enabled: true },
    ]);
  });
});

describe('the stock of a listing', () => {
  const held = stock({ available: 1, reserved: { a1: 2, a2: 1 }, settled: { a3: 4 } });

  test('what auctions hold is summed over the auctions', () => {
    expect(heldOf(held, 'reserved')).toBe(3);
    expect(heldOf(held, 'allocated')).toBe(0);
    expect(totalOf(held)).toBe(8);
  });

  test('is said in one line, leaving out what nothing is held in', () => {
    expect(heldLine(held)).toBe('3 reserved · 4 settled');
    expect(heldLine(stock())).toBeNull();
  });
});
