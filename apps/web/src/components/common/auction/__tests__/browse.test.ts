import type { Auction } from '@oxneer/api';

import { itemsOfUnit, pictureListingIdOf } from '../auction-unit';
import { hasFilters, NO_FILTERS, toVisibleAuctionQuery } from '../browse-filters';
import { browseTimingOf } from '../browse-timing';
import { wordsOf } from '../direction-words';
import { ownInvitationStateOf, takesPart } from '../own-invitation';

const NOW = Date.parse('2026-12-20T10:00:00+05:30');
const HOUR = 60 * 60_000;
const at = (hoursFromNow: number) => new Date(NOW + hoursFromNow * HOUR).toISOString();

/** An auction with only what the function under test reads of it. */
function auctionWith(part: Record<string, unknown>): Auction {
  return part as unknown as Auction;
}

const status = (name: string) => ({ type: { [name]: name } });

describe('the filters of the grid', () => {
  test('nothing set is no filter, and asks for the page alone', () => {
    expect(hasFilters(NO_FILTERS)).toBe(false);
    expect(toVisibleAuctionQuery(NO_FILTERS, 0, 12)).toEqual({ page: 0, size: 12 });
  });

  test('blanks are no search', () => {
    const filters = { ...NO_FILTERS, search: '   ' };

    expect(hasFilters(filters)).toBe(false);
    expect(toVisibleAuctionQuery(filters, 0, 12).phrases).toBeUndefined();
  });

  test.each([
    [{ search: 'watch' }],
    [{ categories: ['c1'] }],
    [{ subCategories: ['s1'] }],
    [{ direction: 'REVERSE' as const }],
    [{ fromDate: '2026-12-20' }],
    [{ tillDate: '2026-12-20' }],
  ])('%j is a filter', (set) => {
    expect(hasFilters({ ...NO_FILTERS, ...set })).toBe(true);
  });

  test('the words typed are one phrase, without the blanks around them', () => {
    const query = toVisibleAuctionQuery({ ...NO_FILTERS, search: '  gold watch ' }, 2, 12);

    expect(query).toEqual({ phrases: ['gold watch'], page: 2, size: 12 });
  });

  test('categories, sub-categories and a direction are sent as they are chosen', () => {
    const query = toVisibleAuctionQuery(
      { ...NO_FILTERS, categories: ['c1', 'c2'], subCategories: ['s1'], direction: 'FORWARD' },
      0,
      12,
    );

    expect(query).toMatchObject({
      categories: ['c1', 'c2'],
      subCategories: ['s1'],
      direction: 'FORWARD',
    });
  });

  test('the days are the viewer’s own, from their first moment to their last', () => {
    const query = toVisibleAuctionQuery(
      { ...NO_FILTERS, fromDate: '2026-12-20', tillDate: '2026-12-21' },
      0,
      12,
    );

    expect(query.fromTime).toBe(new Date(2026, 11, 20, 0, 0, 0, 0).toISOString());
    expect(query.tillTime).toBe(new Date(2026, 11, 21, 23, 59, 59, 999).toISOString());
  });
});

describe('what the auction is to the signed-in person', () => {
  const own = (statusName: string, rest: Record<string, unknown> = {}) =>
    ownInvitationStateOf(
      auctionWith({ myInvitation: { status: { [statusName]: statusName }, ...rest } }),
    );

  test('nothing for a visitor, and for someone who has nothing to do with it', () => {
    expect(ownInvitationStateOf(auctionWith({}))).toBeNull();
    expect(ownInvitationStateOf(auctionWith({ myInvitation: null }))).toBeNull();
    expect(ownInvitationStateOf(auctionWith({ myInvitation: {} }))).toBeNull();
  });

  test('invited to a private auction: to accept by when the invitation expires', () => {
    expect(own('INVITED', { expiresAt: at(5) })).toEqual({ kind: 'INVITED', acceptBy: at(5) });
    expect(own('INVITED')).toEqual({ kind: 'INVITED', acceptBy: null });
  });

  test('told about a public auction: to join before its entry closes', () => {
    const auction = auctionWith({
      myInvitation: { status: { ANNOUNCED: 'Announced' } },
      entryClosesAt: at(8),
    });

    expect(ownInvitationStateOf(auction)).toEqual({ kind: 'ANNOUNCED', joinBefore: at(8) });
  });

  test('NA is someone who takes part in a public auction, ACCEPTED in a private one', () => {
    expect(own('NA')).toEqual({ kind: 'JOINED' });
    expect(own('ACCEPTED')).toEqual({ kind: 'ACCEPTED' });
  });

  test.each(['DECLINED', 'EXPIRED', 'CANCELLED', 'REVOKED', 'SOMETHING_NEW'])(
    'an invitation that is %s is no state to show',
    (statusName) => {
      expect(own(statusName)).toBeNull();
    },
  );

  test('only who joined or accepted takes part: an invitation alone does not count', () => {
    expect(takesPart(own('NA'))).toBe(true);
    expect(takesPart(own('ACCEPTED'))).toBe(true);
    expect(takesPart(own('INVITED', { expiresAt: at(5) }))).toBe(false);
    expect(takesPart(own('ANNOUNCED'))).toBe(false);
    expect(takesPart(null)).toBe(false);
  });
});

describe('the time a card shows', () => {
  const published = (startsInHours: number) =>
    auctionWith({
      status: status('PUBLISHED'),
      schedule: { startTime: at(startsInHours), endTime: at(startsInHours + 2) },
      closesAt: at(startsInHours + 2),
    });

  test('a live auction counts down to its close as offers moved it, not to the scheduled end', () => {
    const live = auctionWith({
      status: status('LIVE'),
      schedule: { startTime: at(-1), endTime: at(1) },
      closesAt: at(1.5),
    });

    expect(browseTimingOf(live, NOW)).toEqual({ kind: 'CLOSES_IN', at: at(1.5) });
  });

  test('a live auction without a close of its round counts down to the scheduled end', () => {
    const live = auctionWith({
      status: status('LIVE'),
      schedule: { startTime: at(-1), endTime: at(1) },
    });

    expect(browseTimingOf(live, NOW)).toEqual({ kind: 'CLOSES_IN', at: at(1) });
  });

  test('a start less than a day away is counted down, a later one is a date', () => {
    expect(browseTimingOf(published(23), NOW)).toEqual({ kind: 'STARTS_IN', at: at(23) });
    expect(browseTimingOf(published(25), NOW)).toEqual({ kind: 'STARTS_AT', at: at(25) });
  });

  test('the status decides, not the clock: past its start and still published, it is about to start', () => {
    expect(browseTimingOf(published(-0.01), NOW)).toEqual({ kind: 'STARTS_IN', at: at(-0.01) });
  });

  test('an answer without a time shows none', () => {
    expect(browseTimingOf(auctionWith({ status: status('PUBLISHED') }), NOW)).toEqual({
      kind: 'NONE',
    });
    expect(browseTimingOf(auctionWith({ status: status('LIVE') }), NOW)).toEqual({ kind: 'NONE' });
  });
});

describe('the unit of an auction', () => {
  const item = (id: string) => ({ id, name: id, quantity: 1 });

  test('a single item and several pieces of one have one item, a bundle several', () => {
    const single = { type: { SINGLE_UNIT: 'Single' }, item: item('l1') };
    const pieces = { type: { MULTI_UNIT: 'Multi' }, item: item('l2') };
    const bundle = { type: { BUNDLE: 'Bundle' }, items: [item('l3'), item('l4')] };

    expect(itemsOfUnit(single as never).map((each) => each.id)).toEqual(['l1']);
    expect(itemsOfUnit(pieces as never).map((each) => each.id)).toEqual(['l2']);
    expect(itemsOfUnit(bundle as never).map((each) => each.id)).toEqual(['l3', 'l4']);
    expect(itemsOfUnit(null)).toEqual([]);
  });

  test('the first listing of the unit gives the card its picture', () => {
    const bundle = { type: { BUNDLE: 'Bundle' }, items: [item('l3'), item('l4')] };

    expect(pictureListingIdOf(auctionWith({ unit: bundle }))).toBe('l3');
    expect(pictureListingIdOf(auctionWith({}))).toBeNull();
  });
});

describe('the words of a direction', () => {
  test('a forward auction sells to bidders, a reverse one buys from suppliers', () => {
    expect(wordsOf(auctionWith({ direction: { FORWARD: 'Forward' } }))).toEqual({
      side: 'Selling',
      offer: 'bid',
      participant: 'bidder',
      openingPrice: 'Opening bid',
      standingPrice: 'Standing bid',
    });
    expect(wordsOf(auctionWith({ direction: { REVERSE: 'Reverse' } }))).toEqual({
      side: 'Buying',
      offer: 'ask',
      participant: 'supplier',
      openingPrice: 'Opening ask',
      standingPrice: 'Standing ask',
    });
  });
});
