/** @jest-environment node */
import type { Auction, AuctionStatusName } from '@oxneer/api';

import { P, viewerOf, type Permission } from '@/lib/permissions';

import { auctionViewActions, buttonsOf, menuOf } from '../auction-view-actions';

function auctionIn(name: AuctionStatusName): Pick<Auction, 'status'> {
  return { status: { type: { [name]: name } } as unknown as Auction['status'] };
}

function viewerWith(permissions: readonly Permission[]) {
  return viewerOf({ username: 'viewer', permissions: [...permissions] } as Parameters<
    typeof viewerOf
  >[0]);
}

const SUPERADMIN = viewerWith(['platform.superadmin' as Permission]);
const READER = viewerWith([P.auctions.read]);

const namesOf = (actions: ReturnType<typeof auctionViewActions>) =>
  actions.map((state) => state.action);

describe('auctionViewActions, by status, for someone who may do everything', () => {
  it('a draft: its setup and its delete; publishing waits for the schedule', () => {
    const actions = auctionViewActions(auctionIn('DRAFT'), SUPERADMIN);

    expect(namesOf(actions)).toEqual(['edit', 'publish', 'delete']);
    expect(actions[1]).toEqual({
      action: 'publish',
      enabled: false,
      reason: 'Set its schedule first: an auction without one can’t be published',
    });
  });

  it('a scheduled auction: its setup, its publishing and its delete', () => {
    const actions = auctionViewActions(auctionIn('SCHEDULED'), SUPERADMIN);

    expect(namesOf(actions)).toEqual(['edit', 'publish', 'delete']);
    expect(actions.every((state) => state.enabled)).toBe(true);
  });

  it.each(['PUBLISHED', 'LIVE'] as const)(
    'a %s auction can be cancelled; its setup is frozen and it can’t be deleted',
    (status) => {
      expect(namesOf(auctionViewActions(auctionIn(status), SUPERADMIN))).toEqual(['cancel']);
    },
  );

  it.each(['CLOSED', 'AWARDED', 'SETTLED', 'CANCELLED', 'FAILED', 'UNFULFILLED'] as const)(
    'a %s auction has no action of the header',
    (status) => {
      expect(auctionViewActions(auctionIn(status), SUPERADMIN)).toEqual([]);
    },
  );
});

describe('auctionViewActions, by permission', () => {
  it('who only reads is offered nothing, in any status', () => {
    for (const status of ['DRAFT', 'SCHEDULED', 'PUBLISHED', 'LIVE'] as const) {
      expect(auctionViewActions(auctionIn(status), READER)).toEqual([]);
    }
  });

  it('each action has its own permission', () => {
    const scheduled = auctionIn('SCHEDULED');

    expect(namesOf(auctionViewActions(scheduled, viewerWith([P.auctions.update])))).toEqual([
      'edit',
    ]);
    expect(namesOf(auctionViewActions(scheduled, viewerWith([P.auctions.publish])))).toEqual([
      'publish',
    ]);
    expect(namesOf(auctionViewActions(scheduled, viewerWith([P.auctions.delete])))).toEqual([
      'delete',
    ]);
    expect(namesOf(auctionViewActions(auctionIn('LIVE'), viewerWith([P.auctions.cancel])))).toEqual(
      ['cancel'],
    );
    expect(auctionViewActions(auctionIn('LIVE'), viewerWith([P.auctions.delete]))).toEqual([]);
  });
});

describe('where the header shows an action', () => {
  it('what leads into the setup is a button; what ends the auction is in the menu', () => {
    const scheduled = auctionViewActions(auctionIn('SCHEDULED'), SUPERADMIN);
    const live = auctionViewActions(auctionIn('LIVE'), SUPERADMIN);

    expect(namesOf(buttonsOf(scheduled))).toEqual(['edit', 'publish']);
    expect(namesOf(menuOf(scheduled))).toEqual(['delete']);
    expect(buttonsOf(live)).toEqual([]);
    expect(namesOf(menuOf(live))).toEqual(['cancel']);
  });
});
