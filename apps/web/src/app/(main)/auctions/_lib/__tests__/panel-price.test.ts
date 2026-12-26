import type { Auction } from '@oxneer/api';

import { panelPriceOf } from '../panel-price';

type Part = Parameters<typeof panelPriceOf>[0];

const auctionWith = (status: string, round?: Record<string, unknown> | null): Part =>
  ({
    status: { type: { [status]: status } },
    unit: { openingPrice: 10000 },
    round,
  }) as unknown as Pick<Auction, 'status' | 'round' | 'unit'>;

const active = (part: Record<string, unknown>) => ({ status: { ACTIVE: 'Active' }, ...part });

describe('the price of the auction page’s panel', () => {
  test('before the start is the price the auction opens at', () => {
    expect(panelPriceOf(auctionWith('PUBLISHED', null))).toEqual({
      kind: 'OPENING',
      amount: 10000,
    });
    expect(panelPriceOf(auctionWith('PUBLISHED'))).toEqual({ kind: 'OPENING', amount: 10000 });
  });

  test('of an auction that names no price is nothing', () => {
    const auction = { status: { type: { PUBLISHED: 'Published' } }, unit: null } as unknown as Part;

    expect(panelPriceOf(auction)).toEqual({ kind: 'OPENING', amount: null });
  });

  test('of a live open auction is the round’s standing price, not the unit’s opening price', () => {
    const live = auctionWith('LIVE', active({ type: 'OPEN_ROUND', standingPrice: 10300 }));

    expect(panelPriceOf(live)).toEqual({ kind: 'STANDING', amount: 10300 });
  });

  test('of a live clock is the clock’s price, with what it moves to next and when', () => {
    const live = auctionWith(
      'LIVE',
      active({
        type: 'FIRST_ACCEPTANCE_ROUND',
        standingPrice: 9900,
        clock: { price: 9900, tick: 1, nextPrice: 9800, nextChangeAt: '2026-12-26T12:56:58+05:30' },
      }),
    );

    expect(panelPriceOf(live)).toEqual({
      kind: 'CLOCK',
      amount: 9900,
      nextPrice: 9800,
      nextChangeAt: '2026-12-26T12:56:58+05:30',
    });
  });

  test('of a clock at its floor names no next price', () => {
    const live = auctionWith(
      'LIVE',
      active({
        type: 'LAST_REMAINING_ROUND',
        standingPrice: 9000,
        clock: { price: 9000, tick: 10 },
      }),
    );

    expect(panelPriceOf(live)).toEqual({
      kind: 'CLOCK',
      amount: 9000,
      nextPrice: null,
      nextChangeAt: null,
    });
  });

  test('of a clock is read from the round’s standing price, the one field every mechanism has', () => {
    const live = auctionWith(
      'LIVE',
      active({ type: 'FIRST_ACCEPTANCE_ROUND', standingPrice: 9700, clock: { tick: 3 } }),
    );

    expect(panelPriceOf(live)).toMatchObject({ kind: 'CLOCK', amount: 9700 });
  });

  test('of an auction that is live no more is the opening price, whatever its round still says', () => {
    const closed = auctionWith('CLOSED', active({ type: 'OPEN_ROUND', standingPrice: 10300 }));

    expect(panelPriceOf(closed)).toEqual({ kind: 'OPENING', amount: 10000 });
  });

  test('of a live sealed auction is none: nobody sees an offer until the close', () => {
    const live = auctionWith('LIVE', active({ type: 'SEALED_ROUND' }));

    expect(panelPriceOf(live)).toEqual({ kind: 'SEALED' });
  });

  test('of a live auction whose round names no price is the opening price', () => {
    const live = auctionWith('LIVE', active({ type: 'OPEN_ROUND' }));

    expect(panelPriceOf(live)).toEqual({ kind: 'OPENING', amount: 10000 });
  });

  test.each(['CLOSED', 'AWARDED', 'SETTLED', 'FAILED', 'UNFULFILLED'])(
    'of a %s auction is the opening price again: a cleared round’s price is the result’s to tell',
    (status) => {
      const ended = auctionWith(status, {
        type: 'OPEN_ROUND',
        status: { CLEARED: 'Closed' },
        standingPrice: 10300,
      });

      expect(panelPriceOf(ended)).toEqual({ kind: 'OPENING', amount: 10000 });
    },
  );

  test('of an auction cancelled while live is the opening price: nobody won at the round’s', () => {
    const cancelled = auctionWith('CANCELLED', {
      type: 'OPEN_ROUND',
      status: { VOID: 'Cancelled' },
      standingPrice: 10300,
    });

    expect(panelPriceOf(cancelled)).toEqual({ kind: 'OPENING', amount: 10000 });
  });

  test('of a live auction whose round is no longer active is the opening price', () => {
    const closing = auctionWith('LIVE', {
      type: 'OPEN_ROUND',
      status: { CLEARED: 'Closed' },
      standingPrice: 10300,
    });

    expect(panelPriceOf(closing)).toEqual({ kind: 'OPENING', amount: 10000 });
  });
});
