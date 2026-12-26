/** @jest-environment node */
import type { Auction } from '@oxneer/api';

import { unitFactsOf } from '../item';

function auctionWith(unit: unknown): Pick<Auction, 'unit'> {
  return { unit } as Pick<Auction, 'unit'>;
}

describe('unitFactsOf', () => {
  it('a single item is one listing with its quantity and the opening price', () => {
    const single = auctionWith({
      type: { SINGLE_UNIT: 'Single Item (Atomic)' },
      name: 'Phone',
      item: { id: 'l1', name: 'Phone', description: null, quantity: 1 },
      openingPrice: 10000,
    });

    expect(unitFactsOf(single)).toEqual({
      kind: 'Single Item (Atomic)',
      name: 'Phone',
      openingPrice: 10000,
      items: [{ listingId: 'l1', name: 'Phone', description: null, quantity: 1 }],
    });
  });

  it('a bundle is every listing in it, sold together at one opening price', () => {
    const bundle = auctionWith({
      type: { BUNDLE: 'Bundle' },
      name: 'Office lot',
      items: [
        { id: 'l1', name: 'Desks', description: 'Oak', quantity: 4 },
        { id: 'l2', name: 'Chairs', quantity: 8 },
      ],
      openingPrice: 55000.5,
    });

    expect(unitFactsOf(bundle)).toEqual({
      kind: 'Bundle',
      name: 'Office lot',
      openingPrice: 55000.5,
      items: [
        { listingId: 'l1', name: 'Desks', description: 'Oak', quantity: 4 },
        { listingId: 'l2', name: 'Chairs', description: null, quantity: 8 },
      ],
    });
  });

  it('is nothing where the auction was read without its unit', () => {
    expect(unitFactsOf(auctionWith(null))).toBeNull();
    expect(unitFactsOf({})).toBeNull();
  });
});
