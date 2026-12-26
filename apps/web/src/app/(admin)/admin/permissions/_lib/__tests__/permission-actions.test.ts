import { P, type Permission, type Viewer } from '@/lib/permissions';

import { isOffered, permissionActions } from '../permission-actions';

const viewerHolding = (held: Permission[]): Viewer => ({
  username: 'someone',
  can: (permission) => held.includes(permission),
  canAny: (permissions) => permissions.some((permission) => held.includes(permission)),
  canGiveAccess: false,
});

const viewBanks = { name: 'master.data.banks.read' };

const namesOf = (viewer: Viewer, permission = viewBanks) =>
  permissionActions(permission, viewer).map((state) => state.action);

describe('what a viewer may do to a permission', () => {
  test('who may change permissions edits one: its label and its description', () => {
    const editor = viewerHolding([P.permissions.update]);

    expect(namesOf(editor)).toEqual(['edit', 'copyName']);
    expect(isOffered(permissionActions(viewBanks, editor), 'edit')).toBe(true);
  });

  test('who may only read them looks at one', () => {
    const reader = viewerHolding([P.permissions.read]);

    expect(namesOf(reader)).toEqual(['view', 'copyName']);
    expect(isOffered(permissionActions(viewBanks, reader), 'edit')).toBe(false);
  });

  test.each(['platform.system', 'platform.superadmin'])(
    'nobody edits %s: the backend refuses every change of it',
    (name) => {
      const editor = viewerHolding([P.permissions.read, P.permissions.update]);

      expect(namesOf(editor, { name })).toEqual(['view', 'copyName']);
    },
  );

  test('nobody is offered a create or a delete: the backend has neither', () => {
    const everything = viewerHolding([P.permissions.read, P.permissions.update]);

    expect(namesOf(everything)).not.toContain('delete');
    expect(namesOf(everything)).not.toContain('create');
  });
});
