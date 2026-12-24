import type { Schemas, SessionInfo } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import {
  AREA_OPENED_BY,
  AREA_PREFIX,
  P,
  can,
  canAny,
  canEnterAdmin,
  canOpenArea,
  heldBy,
  holdsEverything,
  viewerOf,
  type AdminArea,
  type Permission,
} from '../permissions';

type BackendPermission = Schemas['PermissionVM'];

/** `GET /permissions`, as the backend answered it. */
const backendPermissions = recordedAnswer('168-permissions.json').body as BackendPermission[];
const backendNames = backendPermissions.map((permission) => permission.name);
const namesInP = Object.values(P).flatMap((group) => Object.values(group)) as Permission[];

/** A user with the role `auctions.admin`, a self-registered participant, and the seed admin. */
const auctioneer = recordedAnswer('020-me-auctioneer.json').body as SessionInfo;
const participant = recordedAnswer('181-me-participant.json').body as SessionInfo;
const superadmin: SessionInfo = { ...auctioneer, permissions: ['platform.superadmin'] };
const systemUser: SessionInfo = { ...auctioneer, permissions: ['platform.system'] };

const AREAS = Object.keys(AREA_OPENED_BY) as AdminArea[];

/** The area a permission is about, by the backend's name of it. */
function areaOf(name: string): AdminArea | undefined {
  return AREAS.find((area) => name.startsWith(AREA_PREFIX[area]));
}

function impliedBy(name: string): string[] {
  const permission = backendPermissions.find((candidate) => candidate.name === name);
  return permission?.implied ?? [];
}

/** Whether a permission of another area brings this one along. */
function comesWithAnotherArea(name: string): boolean {
  return backendPermissions.some(
    (other) => areaOf(other.name) !== areaOf(name) && impliedBy(other.name).includes(name),
  );
}

describe('P, the names of the permissions', () => {
  test('every name is one the backend has', () => {
    expect(namesInP.filter((name) => !backendNames.includes(name))).toEqual([]);
  });

  test('every permission of the backend has a name here', () => {
    expect(backendNames.filter((name) => !namesInP.includes(name as Permission))).toEqual([]);
  });

  test('no name is there twice', () => {
    expect(new Set(namesInP).size).toBe(namesInP.length);
  });
});

describe('can', () => {
  test('is the permission held', () => {
    const held = heldBy(auctioneer);

    expect(can(held, P.auctions.publish)).toBe(true);
    expect(can(held, P.users.delete)).toBe(false);
  });

  test('the superadmin and a system user pass every check, holding one permission', () => {
    expect(can(heldBy(superadmin), P.users.delete)).toBe(true);
    expect(can(heldBy(systemUser), P.auctions.award)).toBe(true);
    expect(holdsEverything(heldBy(auctioneer))).toBe(false);
  });

  test('nobody signed in can do nothing', () => {
    expect(can(heldBy(null), P.auctions.read)).toBe(false);
    expect(canAny(heldBy(null), [P.auctions.read, P.listings.read])).toBe(false);
  });

  test('canAny needs one of them', () => {
    const held = heldBy(auctioneer);

    expect(canAny(held, [P.users.delete, P.auctions.read])).toBe(true);
    expect(canAny(held, [P.users.delete, P.roles.create])).toBe(false);
    expect(canAny(held, [])).toBe(false);
    expect(canAny(heldBy(superadmin), [])).toBe(true);
  });
});

describe('viewerOf', () => {
  test('answers for the signed-in user', () => {
    const viewer = viewerOf(auctioneer);

    expect(viewer.username).toBe('probe.aucjduig');
    expect(viewer.can(P.auctions.cancel)).toBe(true);
    expect(viewer.can(P.users.create)).toBe(false);
    expect(viewer.canAny([P.users.create, P.participants.invite])).toBe(true);
  });

  test('only who holds everything gives roles and permissions', () => {
    const securityAdmin: SessionInfo = {
      ...auctioneer,
      permissions: [P.users.updateAccess, P.roles.create, P.roles.update],
    };

    expect(viewerOf(securityAdmin).canGiveAccess).toBe(false);
    expect(viewerOf(superadmin).canGiveAccess).toBe(true);
    expect(viewerOf(systemUser).canGiveAccess).toBe(true);
  });

  test('nobody signed in is a viewer who can do nothing', () => {
    const viewer = viewerOf(null);

    expect(viewer.username).toBeNull();
    expect(viewer.can(P.auctions.read)).toBe(false);
    expect(viewer.canGiveAccess).toBe(false);
  });
});

describe('what opens an area of the admin', () => {
  test.each(AREAS)('%s is opened by its own permissions only', (area) => {
    const foreign = AREA_OPENED_BY[area].filter((name) => areaOf(name) !== area);

    expect(foreign).toEqual([]);
  });

  test.each(AREAS)('%s is not opened by a permission that another area brings along', (area) => {
    expect(AREA_OPENED_BY[area].filter(comesWithAnotherArea)).toEqual([]);
  });

  test.each(AREAS)(
    '%s is opened by every permission of its own that nothing brings along',
    (area) => {
      const opening: readonly string[] = AREA_OPENED_BY[area];
      const opens = (name: string) =>
        opening.includes(name) || impliedBy(name).some((implied) => opening.includes(implied));

      const own = backendNames.filter((name) => areaOf(name) === area);
      const leftOut = own.filter((name) => !comesWithAnotherArea(name) && !opens(name));

      expect(leftOut).toEqual([]);
    },
  );

  test('an auctioneer opens the auctions, and not the users the backend lets them read', () => {
    const viewer = viewerOf(auctioneer);

    expect(viewer.can(P.users.read)).toBe(true);
    expect(AREAS.filter((area) => canOpenArea(viewer, area))).toEqual(['auctions']);
  });

  test('the superadmin opens every area', () => {
    const viewer = viewerOf(superadmin);

    expect(AREAS.filter((area) => !canOpenArea(viewer, area))).toEqual([]);
  });

  test('the admin has nothing for a participant', () => {
    expect(canEnterAdmin(viewerOf(participant))).toBe(false);
    expect(canEnterAdmin(viewerOf(null))).toBe(false);
    expect(canEnterAdmin(viewerOf(auctioneer))).toBe(true);
    expect(canEnterAdmin(viewerOf(superadmin))).toBe(true);
  });

  test('one permission of an area is enough to enter the admin', () => {
    const banksReader: SessionInfo = { ...participant, permissions: [P.banks.read] };

    expect(canEnterAdmin(viewerOf(banksReader))).toBe(true);
  });
});
