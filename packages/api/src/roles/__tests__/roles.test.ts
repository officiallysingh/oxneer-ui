/** The roles calls, against the answers recorded from the backend. */
import { listPermissions, updatePermission } from '../permissions';
import {
  createRole,
  deleteRole,
  getRole,
  isRoleNameTaken,
  listRoles,
  updateRole,
  type RoleCreation,
} from '../roles';
import { rolesClientAnswering } from './recorded';

const ID = '6b2f60cf847646b18de46deb';
const VIEW_CATEGORIES = '6b2f543969c30fea3638b2aa';

const NEW_ROLE: RoleCreation = {
  name: 'lane-fifty.recorded',
  label: 'Recorded role',
  description: 'Recorded for the tests of the roles calls',
  permissions: [VIEW_CATEGORIES],
};

describe('reading roles', () => {
  test('the list asks for the permissions of each role', async () => {
    const { api, backend } = rolesClientAnswering('roles-200.json');

    const roles = await listRoles(api);

    expect(backend.onlyCall.path).toBe('/api/v1/roles');
    expect(backend.onlyCall.headers.get('x-expand')).toBe('true');
    expect(roles.map((role) => role.name)).toEqual(['lane-fifty.recorded']);
    expect(roles[0]?.permissions?.map((permission) => permission.name)).toEqual([
      'master.data.categories.read',
    ]);
  });

  test('one role comes with its permissions and the version a change sends back', async () => {
    const { api, backend } = rolesClientAnswering('role-200.json');

    const role = await getRole(api, ID);

    expect(backend.onlyCall.headers.get('x-expand')).toBe('true');
    expect(role.etag).toBe('"0"');
    expect(role.data.label).toBe('Recorded role');
    expect(role.data.permissions).toHaveLength(1);
  });

  test('a role that is gone: role-not-found', async () => {
    const { api } = rolesClientAnswering('role-404.json');

    await expect(getRole(api, ID)).rejects.toMatchObject({ status: 404, code: 'role-not-found' });
  });

  test('a name a role has is taken', async () => {
    const { api, backend } = rolesClientAnswering('role-name-exists-200.json');

    await expect(isRoleNameTaken(api, 'lane-fifty.recorded')).resolves.toBe(true);
    expect(backend.onlyCall.path).toBe('/api/v1/roles/name/lane-fifty.recorded/exists');
  });
});

describe('creating a role', () => {
  test('answers its id and its first version', async () => {
    const { api, backend } = rolesClientAnswering('role-create-201.json');

    const created = await createRole(api, NEW_ROLE);

    expect(JSON.parse(backend.onlyCall.body)).toEqual(NEW_ROLE);
    expect(created).toEqual({ id: ID, etag: '"0"' });
  });

  test('without a permission: refused at the permissions', async () => {
    const { api } = rolesClientAnswering('role-create-400-no-permission.json');

    await expect(createRole(api, { ...NEW_ROLE, permissions: [] })).rejects.toMatchObject({
      status: 400,
      code: 'method-argument-not-valid-exception',
      violations: [{ field: 'permissions', message: 'Choose at least one permission' }],
    });
  });

  test('with a name another role has: a conflict that names no field', async () => {
    const { api } = rolesClientAnswering('role-create-409-conflict.json');

    await expect(createRole(api, NEW_ROLE)).rejects.toMatchObject({
      status: 409,
      code: 'conflict',
      violations: [],
    });
  });
});

describe('changing a role', () => {
  test('sends the version it was read at and answers the next one', async () => {
    const { api, backend } = rolesClientAnswering('role-patch-200.json');

    const saved = await updateRole(api, ID, { label: 'Recorded role, renamed' }, '"0"');

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"0"');
    expect(JSON.parse(backend.onlyCall.body)).toEqual({ label: 'Recorded role, renamed' });
    expect(saved.etag).toBe('"1"');
  });

  test('with the version of before someone else’s change: resource-changed', async () => {
    const { api } = rolesClientAnswering('role-patch-409-changed.json');

    await expect(updateRole(api, ID, { label: 'Recorded role' }, '"0"')).rejects.toMatchObject({
      status: 409,
      code: 'resource-changed',
    });
  });
});

test('deleting a role sends nothing but its id', async () => {
  const { api, backend } = rolesClientAnswering('role-delete-200.json');

  await deleteRole(api, ID);

  expect(backend.onlyCall.method).toBe('DELETE');
  expect(backend.onlyCall.path).toBe(`/api/v1/roles/${ID}`);
});

test('a permission names the permissions it brings along', async () => {
  const { api, backend } = rolesClientAnswering('permissions-200.json');

  const permissions = await listPermissions(api);

  expect(backend.onlyCall.path).toBe('/api/v1/permissions');
  const create = permissions.find(
    (permission) => permission.name === 'master.data.categories.create',
  );
  expect(create?.implied).toEqual(['master.data.categories.read']);
});

describe('changing a permission', () => {
  const HISTORY = '6b2f543969c30fea3638b300';

  test('sends only the label and the description, and no version: a permission has none', async () => {
    const { api, backend } = rolesClientAnswering('permission-patch-200.json');

    await updatePermission(api, HISTORY, {
      description: 'View job executions and triggers history',
    });

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.path).toBe(`/api/v1/permissions/${HISTORY}`);
    expect(backend.onlyCall.headers.get('If-Match')).toBeNull();
    expect(JSON.parse(backend.onlyCall.body)).toEqual({
      description: 'View job executions and triggers history',
    });
  });

  test('a label of one letter is refused at the label', async () => {
    const { api } = rolesClientAnswering('permission-patch-400-label.json');

    await expect(updatePermission(api, HISTORY, { label: 'x' })).rejects.toMatchObject({
      status: 400,
      violations: [{ field: 'label', message: 'size must be between 3 and 255' }],
    });
  });
});
