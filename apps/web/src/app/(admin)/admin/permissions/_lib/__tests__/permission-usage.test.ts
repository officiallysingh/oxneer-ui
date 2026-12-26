import type { Permission, Role } from '@oxneer/api';

import {
  groupedByResource,
  impliedBy,
  matchesQuery,
  rolesByPermission,
  searchedGroups,
  unusedIn,
} from '../permission-usage';

const permission = (
  id: string,
  name: string,
  label: string,
  implied: string[] = [],
): Permission => ({
  id,
  name,
  label,
  description: `${label} of the master data`,
  implied,
});

const VIEW_BANKS = permission('p1', 'master.data.banks.read', 'View Banks');
const CREATE_BANKS = permission('p2', 'master.data.banks.create', 'Create Banks', [
  'master.data.banks.read',
]);
const VIEW_USERS = permission('p3', 'security.users.read', 'View Users', ['hidden.permission']);
const ALL = [CREATE_BANKS, VIEW_USERS, VIEW_BANKS];

const role = (id: string, permissions: Permission[]): Role => ({
  id,
  name: id,
  label: id,
  description: id,
  permissions,
});

describe('the permissions grouped by resource', () => {
  test('each group keeps its permissions whole, with what they bring along', () => {
    const groups = groupedByResource(ALL);

    expect(groups.map((group) => group.key)).toEqual(['master.data.banks', 'security.users']);
    expect(groups[0]?.permissions).toEqual([CREATE_BANKS, VIEW_BANKS]);
    expect(groups[0]?.permissions[0]?.implied).toEqual(['master.data.banks.read']);
  });

  test('the search keeps the groups with a match, and only their matches', () => {
    const found = searchedGroups(groupedByResource(ALL), 'create');

    expect(found.map((group) => group.key)).toEqual(['master.data.banks']);
    expect(found[0]?.permissions).toEqual([CREATE_BANKS]);
  });

  test('what no role includes', () => {
    const usedBy = rolesByPermission([role('banks', [VIEW_BANKS, CREATE_BANKS])]);

    expect(unusedIn(groupedByResource(ALL), usedBy).map((group) => group.key)).toEqual([
      'security.users',
    ]);
  });
});

test('the roles that include a permission', () => {
  const reader = role('reader', [VIEW_BANKS]);
  const admin = role('admin', [VIEW_BANKS, CREATE_BANKS]);

  const usedBy = rolesByPermission([reader, admin]);

  expect(usedBy.get('p1')).toEqual([reader, admin]);
  expect(usedBy.get('p2')).toEqual([admin]);
  expect(usedBy.has('p3')).toBe(false);
});

describe('what a permission brings along', () => {
  test('is named by the label of each permission', () => {
    expect(impliedBy(CREATE_BANKS, ALL)).toEqual([VIEW_BANKS]);
    expect(impliedBy(VIEW_BANKS, ALL)).toEqual([]);
  });

  test('a permission the list does not hold is shown by its name', () => {
    expect(impliedBy(VIEW_USERS, ALL)).toEqual([
      { name: 'hidden.permission', label: 'hidden.permission' },
    ]);
  });
});

test('the search looks at the label, the name and the description, whatever the case', () => {
  expect(matchesQuery(VIEW_BANKS, ' BANKS.read')).toBe(true);
  expect(matchesQuery(VIEW_BANKS, 'master data')).toBe(true);
  expect(matchesQuery(VIEW_BANKS, 'users')).toBe(false);
  expect(matchesQuery(VIEW_BANKS, '  ')).toBe(true);
});
