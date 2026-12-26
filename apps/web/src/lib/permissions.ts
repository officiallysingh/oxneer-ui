/**
 * What the signed-in user may do, by the permissions of the session.
 *
 * The backend stays the authority: this only decides what a screen offers. The names are the
 * backend's, and a test compares them with `GET /permissions`.
 */
import type { SessionInfo } from '@oxneer/api';

const CRUD = <Prefix extends string>(prefix: Prefix) =>
  ({
    read: `${prefix}.read`,
    create: `${prefix}.create`,
    update: `${prefix}.update`,
    delete: `${prefix}.delete`,
  }) as {
    read: `${Prefix}.read`;
    create: `${Prefix}.create`;
    update: `${Prefix}.update`;
    delete: `${Prefix}.delete`;
  };

const CRUD_WITH_AUDIT = <Prefix extends string>(prefix: Prefix) => ({
  ...CRUD(prefix),
  audit: `${prefix}.audit` as `${Prefix}.audit`,
});

/** Every permission the backend checks, by the thing it is about. */
export const P = {
  users: {
    read: 'security.users.read',
    create: 'security.users.create',
    updateBasic: 'security.users.update.basic',
    /** Opens nothing by itself: only a viewer who holds everything gives roles and permissions. */
    updateAccess: 'security.users.update.roles-permissions',
    enableDisable: 'security.users.update.enable-disable',
    unlock: 'security.users.update.unlock',
    promptPasswordChange: 'security.users.update.prompt-change-password',
    resetPassword: 'security.users.update.reset-password',
    delete: 'security.users.delete',
  },
  userBankDetails: CRUD('security.users.bank.details'),
  roles: CRUD('security.roles'),
  permissions: {
    read: 'security.permissions.read',
    update: 'security.permissions.update',
  },
  categories: CRUD('master.data.categories'),
  locations: CRUD('master.data.locations'),
  banks: CRUD('master.data.banks'),
  components: CRUD('templates.components'),
  /** Listing catalogs and custom forms. */
  managedTypes: CRUD('templates.managed-types'),
  listings: CRUD('listings'),
  auctions: {
    ...CRUD_WITH_AUDIT('auctions.basic'),
    schedule: 'auctions.basic.update.status.schedule',
    publish: 'auctions.basic.update.status.publish',
    cancel: 'auctions.basic.update.status.cancel',
    award: 'auctions.basic.update.status.award',
    archive: 'auctions.basic.update.status.archive',
  },
  auctionUnits: CRUD_WITH_AUDIT('auctions.units'),
  auctionPolicies: CRUD_WITH_AUDIT('auctions.policies'),
  auctionWorkflow: CRUD_WITH_AUDIT('auctions.workflow'),
  participants: {
    read: 'auctions.participants.read',
    invite: 'auctions.participants.invite',
    delete: 'auctions.participants.delete',
    updateSteps: 'auctions.participants.steps.update',
    reviewSteps: 'auctions.participants.steps.review',
    refund: 'auctions.participants.refund',
    revoke: 'auctions.participants.revoke',
  },
  offers: { read: 'auctions.offers.read' },
  payments: {
    read: 'payments.read',
    cancel: 'payments.cancel',
    refund: 'payments.refund',
    check: 'payments.check',
  },
  scheduler: {
    readJobs: 'operations.scheduler.jobs.read',
    manageJobs: 'operations.scheduler.jobs.manage',
    readTriggers: 'operations.scheduler.triggers.read',
    manageTriggers: 'operations.scheduler.triggers.manage',
    readHistory: 'operations.scheduler.history.read',
  },
  monitoring: { read: 'operations.monitoring.read' },
  /** Joining an auction, one's own steps, offers and ledger. Every self-registered user has it. */
  participation: { takePart: 'platform.auction.participant' },
} as const;

type ValuesOf<Group> = Group[keyof Group];
export type Permission = ValuesOf<{ [Group in keyof typeof P]: ValuesOf<(typeof P)[Group]> }>;

/** The superadmin and system-level users pass every check of the backend. */
const HOLDS_EVERYTHING = ['platform.superadmin', 'platform.system'];

/** The permissions of a session; `GET /users/me/info` lists the implied ones as well. */
export function heldBy(user: SessionInfo | null): ReadonlySet<string> {
  return new Set(user?.permissions ?? []);
}

export function holdsEverything(held: ReadonlySet<string>): boolean {
  return HOLDS_EVERYTHING.some((all) => held.has(all));
}

export function can(held: ReadonlySet<string>, permission: Permission): boolean {
  return held.has(permission) || holdsEverything(held);
}

export function canAny(held: ReadonlySet<string>, permissions: readonly Permission[]): boolean {
  return holdsEverything(held) || permissions.some((permission) => held.has(permission));
}

/** The person looking at a screen, as a feature's table of actions needs them. */
export interface Viewer {
  /** Null when nobody is signed in. */
  username: string | null;
  can: (permission: Permission) => boolean;
  canAny: (permissions: readonly Permission[]) => boolean;
  /**
   * May give roles and permissions to a user, and create, change and delete roles. The backend
   * allows that only to who holds everything, whatever else a user holds.
   */
  canGiveAccess: boolean;
}

export function viewerOf(user: SessionInfo | null): Viewer {
  const held = heldBy(user);
  return {
    username: user?.username ?? null,
    can: (permission) => can(held, permission),
    canAny: (permissions) => canAny(held, permissions),
    canGiveAccess: holdsEverything(held),
  };
}

/**
 * One action a screen may offer on a record. A feature's table lists only the actions to show:
 * an action the viewer lacks the permission for, or that does not apply to the record, is left
 * out; one the viewer may do, but not to this record now, is disabled with the reason.
 */
export type ActionState<Action extends string = string> =
  { action: Action; enabled: true } | { action: Action; enabled: false; reason: string };

/** The backend's prefix of each area's permission names. */
export const AREA_PREFIX = {
  users: 'security.users.',
  roles: 'security.roles.',
  permissions: 'security.permissions.',
  categories: 'master.data.categories.',
  locations: 'master.data.locations.',
  banks: 'master.data.banks.',
  components: 'templates.components.',
  managedTypes: 'templates.managed-types.',
  listings: 'listings.',
  auctions: 'auctions.',
} as const;

export type AdminArea = keyof typeof AREA_PREFIX;

/**
 * What opens each area of the admin: its read permission.
 *
 * Decided on 2026-12-26: what the backend lets a person read or change is what the UI shows
 * them. Every other permission of an area brings its read permission along, and
 * `GET /users/me/info` lists what is brought along, so the read permission stands for "holds
 * anything of this area". It does not matter how the person came to hold it: the backend gives
 * an auctioneer `security.users.read`, because an auction is shown with its auctioneers, and so
 * an auctioneer sees Users, as a list to read with no action they do not hold. A test checks
 * the rule against the `implied` lists of `GET /permissions`.
 */
export const AREA_OPENED_BY = {
  users: [P.users.read],
  roles: [P.roles.read],
  permissions: [P.permissions.read],
  categories: [P.categories.read],
  locations: [P.locations.read],
  banks: [P.banks.read],
  components: [P.components.read],
  managedTypes: [P.managedTypes.read],
  listings: [P.listings.read],
  auctions: [P.auctions.read],
} as const satisfies Record<AdminArea, readonly Permission[]>;

const allOf = (...groups: Record<string, Permission>[]): Permission[] =>
  groups.flatMap((group) => Object.values(group));

/** Every permission of each area, the ones that change something included. */
const AREA_PERMISSIONS: Record<AdminArea, readonly Permission[]> = {
  users: allOf(P.users, P.userBankDetails),
  roles: allOf(P.roles),
  permissions: allOf(P.permissions),
  categories: allOf(P.categories),
  locations: allOf(P.locations),
  banks: allOf(P.banks),
  components: allOf(P.components),
  managedTypes: allOf(P.managedTypes),
  listings: allOf(P.listings),
  auctions: allOf(
    P.auctions,
    P.auctionUnits,
    P.auctionPolicies,
    P.auctionWorkflow,
    P.participants,
    P.offers,
  ),
};

export function canOpenArea(viewer: Viewer, area: AdminArea): boolean {
  return viewer.canAny(AREA_OPENED_BY[area]);
}

/**
 * How many of an area's permissions the viewer holds: a measure of how much of their work is
 * there. An auctioneer holds some thirty of the auctions and reads a few other lists besides.
 */
export function heldInArea(viewer: Viewer, area: AdminArea): number {
  return AREA_PERMISSIONS[area].filter((permission) => viewer.can(permission)).length;
}

/** Whether the admin has anything for this person. A participant has nothing there. */
export function canEnterAdmin(viewer: Viewer): boolean {
  return (Object.keys(AREA_OPENED_BY) as AdminArea[]).some((area) => canOpenArea(viewer, area));
}
