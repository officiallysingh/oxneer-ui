import { P, viewerOf, type Permission } from '@/lib/permissions';

import { bulkUserActions, deleteWarning, isOffered, stateOf, userActions } from '../user-actions';

const ASHA = { username: 'asha.rao', enabled: true, accountNonLocked: true };

function viewerWith(permissions: readonly Permission[], username = 'viewer') {
  return viewerOf({ username, permissions: [...permissions] } as Parameters<typeof viewerOf>[0]);
}

const SUPERADMIN = viewerOf({
  username: 'superadmin',
  permissions: ['platform.superadmin'],
} as Parameters<typeof viewerOf>[0]);

const namesOf = (actions: ReturnType<typeof userActions>) => actions.map((state) => state.action);

describe('userActions', () => {
  it('offers only the view to someone who may only read', () => {
    expect(userActions(ASHA, viewerWith([P.users.read]))).toEqual([
      { action: 'view', enabled: true },
    ]);
  });

  it('offers everything that applies to the superadmin, in the order of the menu', () => {
    expect(namesOf(userActions(ASHA, SUPERADMIN))).toEqual([
      'view',
      'edit',
      'manageAccess',
      'resetPassword',
      'disable',
      'delete',
    ]);
  });

  it.each([
    [P.users.updateBasic, 'edit'],
    [P.users.promptPasswordChange, 'edit'],
    [P.users.resetPassword, 'resetPassword'],
    [P.users.enableDisable, 'disable'],
    [P.users.delete, 'delete'],
  ] as const)('offers for %s the action %s', (permission, action) => {
    expect(namesOf(userActions(ASHA, viewerWith([permission])))).toContain(action);
  });

  it('leaves out the delete for a viewer without the permission to delete', () => {
    const everythingElse = [
      P.users.read,
      P.users.updateBasic,
      P.users.enableDisable,
      P.users.unlock,
      P.users.resetPassword,
      P.users.updateAccess,
    ];

    expect(stateOf(userActions(ASHA, viewerWith(everythingElse)), 'delete')).toBeUndefined();
  });

  it('does not offer the access to a users administrator: the backend gives it only for who holds everything', () => {
    const usersAdministrator = viewerWith([P.users.updateBasic, P.users.updateAccess]);

    expect(stateOf(userActions(ASHA, usersAdministrator), 'manageAccess')).toBeUndefined();
  });

  it('offers to enable a disabled user, and to disable an enabled one', () => {
    const viewer = viewerWith([P.users.enableDisable]);

    expect(namesOf(userActions({ ...ASHA, enabled: false }, viewer))).toContain('enable');
    expect(namesOf(userActions({ ...ASHA, enabled: false }, viewer))).not.toContain('disable');
    expect(namesOf(userActions(ASHA, viewer))).not.toContain('enable');
  });

  it('offers the unlock only for a locked account, and only with its permission', () => {
    const locked = { ...ASHA, accountNonLocked: false };

    expect(namesOf(userActions(locked, viewerWith([P.users.unlock])))).toContain('unlock');
    expect(namesOf(userActions(ASHA, viewerWith([P.users.unlock])))).not.toContain('unlock');
    expect(namesOf(userActions(locked, viewerWith([P.users.enableDisable])))).not.toContain(
      'unlock',
    );
  });

  it('shows the delete of one’s own account disabled, with the reason', () => {
    const own = userActions(ASHA, viewerWith([P.users.delete], 'asha.rao'));

    expect(stateOf(own, 'delete')).toEqual({
      action: 'delete',
      enabled: false,
      reason: 'You can’t delete your own account',
    });
    expect(isOffered(own, 'delete')).toBe(false);
  });

  it('shows the access of one’s own account disabled, with the reason', () => {
    const own = userActions({ ...ASHA, username: 'superadmin' }, SUPERADMIN);

    expect(stateOf(own, 'manageAccess')).toEqual({
      action: 'manageAccess',
      enabled: false,
      reason: 'You can’t change your own roles and permissions',
    });
  });

  it('offers nothing but the view while nobody is signed in', () => {
    expect(namesOf(userActions(ASHA, viewerOf(null)))).toEqual(['view']);
  });
});

describe('isOffered', () => {
  it('is true for an action that is in the list and enabled', () => {
    const actions = userActions(ASHA, viewerWith([P.users.updateBasic]));

    expect(isOffered(actions, 'edit')).toBe(true);
    expect(isOffered(actions, 'delete')).toBe(false);
  });
});

describe('bulkUserActions', () => {
  it('offers what the viewer may do to several users', () => {
    expect(bulkUserActions(viewerWith([P.users.read]))).toEqual([]);
    expect(bulkUserActions(viewerWith([P.users.enableDisable]))).toEqual(['enable', 'disable']);
    expect(bulkUserActions(viewerWith([P.users.updateAccess]))).toEqual([]);
    expect(bulkUserActions(SUPERADMIN)).toEqual(['enable', 'disable', 'assignRole']);
  });
});

describe('deleteWarning', () => {
  it('is the backend’s fixed text with the name and the username filled in', () => {
    expect(deleteWarning({ firstName: 'Kiran', lastName: 'Shah', username: 'kiran.shah' })).toBe(
      'Delete Kiran Shah (kiran.shah)? They can no longer sign in. This can’t be undone, and the username kiran.shah can never be used again. Their email and mobile number become free for a new account. If they take part in an auction that has not finished, are owed a refund or are named as an auctioneer, those records stay, but they can no longer act on them or get emails about them.',
    );
  });

  it('names a user without a name by the username', () => {
    expect(deleteWarning({ firstName: null, lastName: null, username: 'kiran.shah' })).toMatch(
      /^Delete kiran\.shah \(kiran\.shah\)\?/,
    );
  });
});
