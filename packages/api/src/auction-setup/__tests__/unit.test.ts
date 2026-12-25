/** The unit of an auction, against the answers recorded from the backend. */
import { getAuction } from '../../auctions';
import {
  createAuction,
  updateAuction,
  type AuctionCreation,
  type AuctionUnitInput,
} from '../basics';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';

const singleUnit = (openingPrice: number, quantity = 1): AuctionUnitInput => ({
  type: 'SINGLE_UNIT',
  name: 'Phones',
  item: { id: ID, name: 'iPhone X', quantity },
  openingPrice,
});

const creationWith = (unit: AuctionUnitInput): AuctionCreation => ({
  type: 'SIMPLE',
  title: 'Vintage watch',
  description: 'A watch from 1962',
  direction: 'FORWARD',
  accessibility: 'PUBLIC',
  settings: {
    currency: 'INR',
    timeZone: 'Asia/Kolkata',
    roundingMode: 'HALF_UP',
    auctioneers: ['kiran.shah'],
  },
  subCategories: [ID],
  unit,
});

describe('the unit an auction reads back', () => {
  test('a single unit: one listing with how many of it, the opening price, and an id of its own', async () => {
    const { api, backend } = setupClientAnswering('auction-unit-single-200.json');

    const { data: auction } = await getAuction(api, ID, ['unit']);

    expect(backend.onlyCall.headers.get('x-expand')).toBe('unit');
    expect(auction.unit).toEqual({
      id: ID,
      type: { SINGLE_UNIT: 'Single Item (Atomic)' },
      name: 'Two phones',
      item: { id: ID, name: 'iPhone X', description: null, quantity: 2 },
      openingPrice: 45000.5,
    });
  });

  test('a bundle: its listings as a list', async () => {
    const { api } = setupClientAnswering('auction-unit-bundle-200.json');

    const { data: auction } = await getAuction(api, ID, ['unit']);

    expect(auction.unit).toMatchObject({
      type: { BUNDLE: 'Bundle of identical or different items (Atomic)' },
      name: 'Phone and more',
      items: [{ id: ID, name: 'iPhone X', quantity: 1 }],
      openingPrice: 90000,
    });
  });
});

describe('a unit the backend refuses', () => {
  test('create, an opening price with more decimals than the currency: the sentence names both', async () => {
    const { api } = setupClientAnswering('auction-create-409-opening-price-too-precise.json');

    await expect(createAuction(api, creationWith(singleUnit(100.005)))).rejects.toMatchObject({
      status: 409,
      code: 'unit-opening-price-too-precise',
      detail: 'The opening price ₹100.005 has more decimals than the currency allows (2)',
    });
  });

  test('create, more than the listing has free: the sentence names neither listing nor stock', async () => {
    const { api } = setupClientAnswering('auction-create-409-not-enough-stock.json');

    await expect(createAuction(api, creationWith(singleUnit(100, 6)))).rejects.toMatchObject({
      status: 409,
      code: 'listing-not-enough-quantity-available',
      detail: 'Not enough quantity available for auction',
    });
  });

  test('update: the same two refusals', async () => {
    const tooPrecise = setupClientAnswering('auction-patch-409-opening-price-too-precise.json');
    await expect(
      updateAuction(tooPrecise.api, ID, { unit: singleUnit(100.005) }, '"3"'),
    ).rejects.toMatchObject({ status: 409, code: 'unit-opening-price-too-precise' });
    // The unit goes whole, and without an id.
    expect(JSON.parse(String(tooPrecise.backend.onlyCall.body))).toEqual({
      unit: singleUnit(100.005),
    });

    const notEnough = setupClientAnswering('auction-patch-409-not-enough-stock.json');
    await expect(
      updateAuction(notEnough.api, ID, { unit: singleUnit(100, 9) }, '"3"'),
    ).rejects.toMatchObject({ status: 409, code: 'listing-not-enough-quantity-available' });
  });
});
