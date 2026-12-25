import type { AuctionStatus, AuctionStatusName } from '@oxneer/api';

import { P, viewerOf, type Permission } from '@/lib/permissions';

import { auctionActions, isOffered, stateOf } from '../auction-actions';

/** The status as the backend sends it: an object, with the name as the key of its type. */
function auctionIn(name: AuctionStatusName) {
  return { status: { type: { [name]: name } } as unknown as AuctionStatus };
}

function viewerWith(permissions: readonly Permission[]) {
  return viewerOf({ username: 'viewer', permissions: [...permissions] } as Parameters<
    typeof viewerOf
  >[0]);
}

const SUPERADMIN = viewerWith(['platform.superadmin' as Permission]);
const READER = viewerWith([P.auctions.read]);

const namesOf = (actions: ReturnType<typeof auctionActions>) =>
  actions.map((state) => state.action);

const ALL_STATUSES: AuctionStatusName[] = [
  'DRAFT',
  'SCHEDULED',
  'PUBLISHED',
  'LIVE',
  'CANCELLED',
  'CLOSED',
  'FAILED',
  'AWARDED',
  'SETTLED',
  'UNFULFILLED',
];

describe('auctionActions, by status, for someone who may do everything', () => {
  it('a draft: its setup, its schedule and its delete; publishing waits for the schedule', () => {
    const actions = auctionActions(auctionIn('DRAFT'), SUPERADMIN);

    expect(namesOf(actions)).toEqual(['view', 'edit', 'schedule', 'publish', 'delete']);
    expect(stateOf(actions, 'publish')).toEqual({
      action: 'publish',
      enabled: false,
      reason: 'Set its schedule first: an auction without one can’t be published',
    });
    expect(isOffered(actions, 'publish')).toBe(false);
  });

  it('a scheduled auction can be published; its schedule is part of its setup', () => {
    const actions = auctionActions(auctionIn('SCHEDULED'), SUPERADMIN);

    expect(namesOf(actions)).toEqual(['view', 'edit', 'publish', 'delete']);
    expect(isOffered(actions, 'publish')).toBe(true);
  });

  it.each(['PUBLISHED', 'LIVE'] as const)('a %s auction can only be cancelled', (status) => {
    expect(namesOf(auctionActions(auctionIn(status), SUPERADMIN))).toEqual(['view', 'cancel']);
  });

  it.each(['CANCELLED', 'CLOSED', 'FAILED', 'AWARDED', 'SETTLED', 'UNFULFILLED'] as const)(
    'a %s auction can only be looked at',
    (status) => {
      expect(namesOf(auctionActions(auctionIn(status), SUPERADMIN))).toEqual(['view']);
    },
  );
});

describe('auctionActions, by permission', () => {
  it.each(ALL_STATUSES)(
    'someone who may only read sees only the view of a %s auction',
    (status) => {
      expect(auctionActions(auctionIn(status), READER)).toEqual([
        { action: 'view', enabled: true },
      ]);
    },
  );

  it.each([
    [P.auctions.update, 'DRAFT', 'edit'],
    [P.auctionPolicies.update, 'SCHEDULED', 'edit'],
    [P.auctionWorkflow.create, 'DRAFT', 'edit'],
    [P.auctions.publish, 'SCHEDULED', 'publish'],
    [P.auctions.delete, 'DRAFT', 'delete'],
    [P.auctions.delete, 'SCHEDULED', 'delete'],
    [P.auctions.cancel, 'PUBLISHED', 'cancel'],
    [P.auctions.cancel, 'LIVE', 'cancel'],
  ] as const)('%s alone gives a %s auction its "%s"', (permission, status, action) => {
    const actions = auctionActions(auctionIn(status), viewerWith([P.auctions.read, permission]));

    expect(namesOf(actions)).toEqual(['view', action]);
  });

  it('the permission to schedule gives a draft its schedule, and with it the way into the setup', () => {
    const viewer = viewerWith([P.auctions.read, P.auctions.schedule]);

    expect(namesOf(auctionActions(auctionIn('DRAFT'), viewer))).toEqual([
      'view',
      'edit',
      'schedule',
    ]);
  });

  it('a permission does not bring back what the status rules out', () => {
    const viewer = viewerWith([P.auctions.read, P.auctions.delete, P.auctions.publish]);

    expect(namesOf(auctionActions(auctionIn('PUBLISHED'), viewer))).toEqual(['view']);
    expect(
      namesOf(auctionActions(auctionIn('SCHEDULED'), viewerWith([P.auctions.cancel]))),
    ).toEqual(['view']);
  });
});
