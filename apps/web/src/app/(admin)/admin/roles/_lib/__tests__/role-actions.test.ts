import type { Viewer } from '@/lib/permissions';

import { deleteWarning, isOffered, mayManageRoles, roleActions } from '../role-actions';

const viewer = (canGiveAccess: boolean): Viewer => ({
  username: 'someone',
  // Holding every permission of roles changes nothing: the backend asks who the person is.
  can: () => true,
  canAny: () => true,
  canGiveAccess,
});

const SUPERADMIN = viewer(true);
const ROLES_ADMIN = viewer(false);

const namesOf = (who: Viewer) => roleActions(who).map((state) => state.action);

describe('what a viewer may do to a role', () => {
  test('who holds everything edits, copies and deletes', () => {
    expect(namesOf(SUPERADMIN)).toEqual(['edit', 'duplicate', 'copyName', 'delete']);
    expect(mayManageRoles(SUPERADMIN)).toBe(true);
  });

  test('everyone else only looks, whatever permissions of roles they hold', () => {
    expect(namesOf(ROLES_ADMIN)).toEqual(['view', 'copyName']);
    expect(mayManageRoles(ROLES_ADMIN)).toBe(false);
  });

  test('a button outside the menu shows only for what is offered', () => {
    expect(isOffered(roleActions(SUPERADMIN), 'edit')).toBe(true);
    expect(isOffered(roleActions(ROLES_ADMIN), 'edit')).toBe(false);
    expect(isOffered(roleActions(ROLES_ADMIN), 'delete')).toBe(false);
  });
});

test('the confirmation of a delete says that the holders are signed out', () => {
  expect(deleteWarning({ label: 'Banks Admin' })).toBe(
    'Delete Banks Admin? It is taken from every user who holds it, and they keep only the ' +
      'permissions they have from other roles or directly. Everyone who holds this role is ' +
      'signed out and has to sign in again. This can’t be undone.',
  );
});
