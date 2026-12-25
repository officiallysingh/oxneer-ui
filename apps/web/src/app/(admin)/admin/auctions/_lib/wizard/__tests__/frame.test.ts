import type { Auction } from '@oxneer/api';

import { frameFactsOf, leadContextOf } from '../frame';

const DRAFT = {
  id: 'a1',
  direction: { FORWARD: 'Forward auction, selling' },
  accessibility: { PUBLIC: 'Open to everyone' },
  settings: { currency: 'INR', timeZone: 'Asia/Kolkata', roundingMode: 'HALF_UP' },
} as unknown as Auction;
const WITH_RULES = {
  ...DRAFT,
  direction: { REVERSE: 'Reverse auction, buying' },
  accessibility: { PRIVATE: 'By invitation only' },
  protocol: { mechanism: { CLOCKED: 'A clock sets the price' } },
} as unknown as Auction;

describe('the facts of an auction beside its summary', () => {
  test('are said in the platform’s labels', () => {
    expect(frameFactsOf(WITH_RULES)).toEqual([
      { key: 'direction', name: 'REVERSE', label: 'Direction', value: 'Reverse auction, buying' },
      { key: 'access', name: 'PRIVATE', label: 'Who can join', value: 'By invitation only' },
      { key: 'mechanism', name: 'CLOCKED', label: 'Mechanism', value: 'A clock sets the price' },
      {
        key: 'regional',
        name: 'INR',
        label: 'Regional settings',
        value: 'INR',
        detail: 'Time zone Asia/Kolkata · rounding half up',
      },
    ]);
  });

  test('leave the mechanism out until the offer rules are saved', () => {
    expect(frameFactsOf(DRAFT).map((fact) => fact.key)).toEqual([
      'direction',
      'access',
      'regional',
    ]);
  });

  test('leave out what the auction does not say', () => {
    expect(frameFactsOf({ id: 'a1' } as Auction)).toEqual([]);
  });
});

describe('what a screen’s lead text is worded by', () => {
  test('a new auction sells, to everyone, until it says otherwise', () => {
    expect(leadContextOf(undefined)).toEqual({ forward: true, isPrivate: false });
  });

  test('a saved auction says its direction and who can join', () => {
    expect(leadContextOf(DRAFT)).toEqual({ forward: true, isPrivate: false });
    expect(leadContextOf(WITH_RULES)).toEqual({ forward: false, isPrivate: true });
  });
});
