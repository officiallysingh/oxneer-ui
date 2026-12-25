/** @jest-environment node */
import type { AuctionPolicy, ReservePricePolicy } from '@oxneer/api';

import {
  reserveBasicsOf,
  reservePolicyAmong,
  reservePolicyOf,
  reserveProblem,
  reserveWriteOf,
  takesNoReserve,
} from '../reserve';
import { initialWizardState, type BasicsState } from '../types';

const basics = (patch: Partial<BasicsState>): BasicsState => ({
  ...initialWizardState.basics,
  direction: 'FORWARD',
  openingPrice: '45000',
  reserveEnabled: true,
  reserveAmount: '50000',
  reserveVisibility: 'HIDDEN',
  ...patch,
});

const saved = (patch: Partial<ReservePricePolicy> = {}): ReservePricePolicy => ({
  id: '65f014c3e9dc326dd15edef7',
  name: 'Reserve Price Policy',
  description: 'Reserve Price Policy',
  order: 1,
  type: { RESERVE_PRICE_POLICY: 'Reserve Price Policy' },
  phase: { CLEARING: 'Applies after the auction has completed' },
  basis: { AMOUNT_BASED: 'Amount Based' },
  value: 5000,
  visibility: { HIDDEN: 'Hidden' },
  ...patch,
});

describe('the reserve price as it is sent', () => {
  test('forward: the distance above the opening price, as an amount', () => {
    expect(reservePolicyOf(basics({ reserveVisibility: 'MET_ONLY' }))).toEqual({
      type: 'RESERVE_PRICE_POLICY',
      name: 'Reserve price',
      basis: 'AMOUNT_BASED',
      value: 5000,
      visibility: 'VISIBLE_ONCE_MET',
    });
  });

  test('reverse: the distance below the starting price, named a maximum price', () => {
    const policy = reservePolicyOf(
      basics({ direction: 'REVERSE', reserveAmount: '40000', reserveVisibility: 'SHOWN' }),
    );

    expect(policy).toMatchObject({ name: 'Maximum price', value: 5000, visibility: 'VISIBLE' });
  });

  test('the distance is exact to the decimals typed, not to what a float makes of them', () => {
    // 100.3 - 100.1 is 0.20000000000000284 in floats, which the backend would refuse as too precise.
    const policy = reservePolicyOf(basics({ openingPrice: '100.1', reserveAmount: '100.3' }));

    expect(policy?.value).toBe(0.2);
  });

  test('decimals the currency does not have are sent as typed: the backend says so', () => {
    const policy = reservePolicyOf(basics({ openingPrice: '45000', reserveAmount: '50000.005' }));

    expect(policy?.value).toBe(5000.005);
  });

  test('the opening price itself as the reserve is a margin of zero', () => {
    expect(reservePolicyOf(basics({ reserveAmount: '45000' }))?.value).toBe(0);
  });

  test('nothing is sent when the reserve is off, or while a price is missing', () => {
    expect(reservePolicyOf(basics({ reserveEnabled: false }))).toBeNull();
    expect(reservePolicyOf(basics({ reserveAmount: '' }))).toBeNull();
    expect(reservePolicyOf(basics({ openingPrice: '' }))).toBeNull();
  });
});

describe('a saved reserve price as the form holds it', () => {
  test('an amount is added to the opening price in a forward auction', () => {
    expect(
      reserveBasicsOf(saved({ visibility: { VISIBLE: 'Visible' } }), '45000', 'FORWARD'),
    ).toEqual({
      reserveEnabled: true,
      reserveAmount: '50000',
      reserveVisibility: 'SHOWN',
    });
  });

  test('and taken off it in a reverse one', () => {
    expect(reserveBasicsOf(saved(), '45000', 'REVERSE').reserveAmount).toBe('40000');
  });

  test('a percentage is one of the opening price', () => {
    const percentage = saved({ basis: { PERCENTAGE_BASED: 'Percentage Based' }, value: 10 });

    expect(reserveBasicsOf(percentage, '45000', 'FORWARD').reserveAmount).toBe('49500');
  });

  test('decimals come back as they were saved', () => {
    expect(reserveBasicsOf(saved({ value: 5000.2 }), '45000.1', 'FORWARD').reserveAmount).toBe(
      '50000.3',
    );
  });

  test('none saved: the reserve is off', () => {
    expect(reserveBasicsOf(undefined, '45000', 'FORWARD')).toEqual({
      reserveEnabled: false,
      reserveAmount: '',
      reserveVisibility: 'HIDDEN',
    });
  });

  test('the reserve is found among the policies of the auction', () => {
    const winner = {
      id: 'w',
      type: { WINNER_DETERMINATION_POLICY: 'Winner Determination Policy' },
    } as unknown as AuctionPolicy;

    expect(reservePolicyAmong([winner, saved()])?.value).toBe(5000);
    expect(reservePolicyAmong([winner])).toBeUndefined();
    expect(reservePolicyAmong(null)).toBeUndefined();
  });
});

describe('what a save does to the reserve price', () => {
  test('none saved and one typed: it is added', () => {
    expect(reserveWriteOf(undefined, basics({}))).toEqual({
      kind: 'add',
      policy: expect.objectContaining({ value: 5000, visibility: 'HIDDEN' }),
    });
  });

  test('one saved and another amount typed: it is changed under its id', () => {
    expect(reserveWriteOf(saved(), basics({ reserveAmount: '52000' }))).toEqual({
      kind: 'change',
      policyId: '65f014c3e9dc326dd15edef7',
      policy: expect.objectContaining({ value: 7000 }),
    });
  });

  test('who sees it changed: it is changed', () => {
    expect(reserveWriteOf(saved(), basics({ reserveVisibility: 'SHOWN' }))?.kind).toBe('change');
  });

  test('the opening price changed under a typed reserve: the margin is changed with it', () => {
    const write = reserveWriteOf(saved(), basics({ openingPrice: '46000' }));

    expect(write).toMatchObject({ kind: 'change', policy: { value: 4000 } });
  });

  test('one saved and the reserve switched off: it is removed', () => {
    expect(reserveWriteOf(saved(), basics({ reserveEnabled: false }))).toEqual({
      kind: 'remove',
      policyId: '65f014c3e9dc326dd15edef7',
    });
  });

  test('nothing changed: nothing is written', () => {
    expect(reserveWriteOf(saved(), basics({}))).toBeNull();
    expect(reserveWriteOf(undefined, basics({ reserveEnabled: false }))).toBeNull();
  });

  test('a percentage saved elsewhere stays one while its price is not touched', () => {
    const percentage = saved({ basis: { PERCENTAGE_BASED: 'Percentage Based' }, value: 10 });

    expect(reserveWriteOf(percentage, basics({ reserveAmount: '49500' }))).toBeNull();
    expect(reserveWriteOf(percentage, basics({ reserveAmount: '49600' }))).toMatchObject({
      kind: 'change',
      policy: { basis: 'AMOUNT_BASED', value: 4600 },
    });
  });
});

describe('what the screen checks itself', () => {
  test('a reserve that is on needs an amount above zero', () => {
    expect(reserveProblem(basics({ reserveAmount: '' }))).toBe(
      'Enter a reserve above zero, or switch the reserve off.',
    );
    expect(reserveProblem(basics({ reserveAmount: '0' }))).toBeDefined();
  });

  test('forward: not below the opening price', () => {
    expect(reserveProblem(basics({ reserveAmount: '44000' }))).toBe(
      'The reserve can’t be below the opening price.',
    );
  });

  test('reverse: not above the starting price', () => {
    expect(reserveProblem(basics({ direction: 'REVERSE', reserveAmount: '46000' }))).toBe(
      'The maximum price can’t be above the starting price.',
    );
  });

  test('a fitting reserve, and one that is off, have no problem', () => {
    expect(reserveProblem(basics({}))).toBeUndefined();
    expect(reserveProblem(basics({ reserveEnabled: false, reserveAmount: '' }))).toBeUndefined();
  });

  test('decimals are left to the backend, which knows the currency', () => {
    expect(reserveProblem(basics({ reserveAmount: '50000.005' }))).toBeUndefined();
  });
});

describe('a mechanism that takes no reserve price', () => {
  const clock = (format: 'FIRST_ACCEPTANCE' | 'LAST_REMAINING') =>
    ({
      mechanism: { CLOCKED: 'Clocked' },
      format: { [format]: format },
    }) as unknown as Parameters<typeof takesNoReserve>[0];

  test('a first acceptance clock: the first to accept wins', () => {
    expect(takesNoReserve(clock('FIRST_ACCEPTANCE'))).toBe(true);
  });

  test('every other one takes it', () => {
    expect(takesNoReserve(clock('LAST_REMAINING'))).toBe(false);
    expect(takesNoReserve({ mechanism: { OPEN: 'Open' } } as never)).toBe(false);
    expect(takesNoReserve(null)).toBe(false);
  });
});
