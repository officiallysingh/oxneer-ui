import type { Role } from '@oxneer/api';

import {
  copyOf,
  nameFromLabel,
  NEW_ROLE,
  orderedErrors,
  permissionChanges,
  roleChange,
  roleCreation,
  roleRules,
  roleToFormValues,
  takenFields,
  type RoleFormValues,
} from '../role-form';

const VALID: RoleFormValues = {
  label: 'Auction Manager',
  name: 'auction.manager',
  description: 'Runs the auctions of a day',
  permissions: ['p2', 'p1'],
};

const BANKS_ADMIN: Role = {
  id: 'r1',
  name: 'master.data.banks.admin',
  label: 'Banks Admin',
  description: 'Manage Banks master data',
  permissions: [
    { id: 'p9', name: 'master.data.banks.read', label: 'View Banks', description: '', implied: [] },
    {
      id: 'p3',
      name: 'master.data.banks.create',
      label: 'Create Banks',
      description: '',
      implied: [],
    },
  ],
};

const messagesOf = (values: RoleFormValues, others: Role[] = []) => {
  const read = roleRules(others).safeParse(values);
  if (read.success) return {};
  // The form shows the first thing wrong with a field.
  const messages: Record<string, string> = {};
  for (const issue of read.error.issues) messages[String(issue.path[0])] ??= issue.message;
  return messages;
};

describe('the rules of a role', () => {
  test('a role with a label, a name, a description and one permission passes', () => {
    expect(messagesOf(VALID)).toEqual({});
  });

  test('a role without a permission is refused at the permissions', () => {
    expect(messagesOf({ ...VALID, permissions: [] })).toEqual({
      permissions: 'Choose at least one permission',
    });
  });

  test('an empty form says what is required, field by field', () => {
    expect(messagesOf(NEW_ROLE)).toEqual({
      label: 'Label is required',
      name: 'Name is required',
      description: 'Description is required',
      permissions: 'Choose at least one permission',
    });
  });

  test('a name takes no digit and no space: the backend refuses both', () => {
    expect(messagesOf({ ...VALID, name: 'auction.manager2' }).name).toMatch(/No numbers/);
    expect(messagesOf({ ...VALID, name: 'auction manager' }).name).toMatch(/No numbers/);
    expect(messagesOf({ ...VALID, name: 'Auction_manager-x.y' })).toEqual({});
  });

  test('a text shorter than three characters is too short', () => {
    expect(messagesOf({ ...VALID, label: 'AM' }).label).toBe('Label needs at least 3 characters');
    expect(messagesOf({ ...VALID, description: 'ab' }).description).toBe(
      'Description needs at least 3 characters',
    );
  });

  test('the texts are saved without the spaces around them', () => {
    const read = roleRules([]).parse({ ...VALID, label: '  Auction Manager ' });
    expect(read.label).toBe('Auction Manager');
  });

  test('what another role has is refused at its field', () => {
    const likeBanksAdmin = {
      ...VALID,
      label: 'Banks Admin',
      description: 'Manage Banks master data',
    };
    expect(messagesOf(likeBanksAdmin, [BANKS_ADMIN])).toEqual({
      label: 'Another role has this label',
      description: 'Another role has this description. Describe this one in other words.',
    });
  });
});

describe('what another role has', () => {
  test('is named by field', () => {
    expect(takenFields({ ...VALID, name: BANKS_ADMIN.name }, [BANKS_ADMIN])).toEqual(['name']);
    expect(takenFields(VALID, [BANKS_ADMIN])).toEqual([]);
  });

  test('an empty field is taken by nobody', () => {
    const noDescription = { ...BANKS_ADMIN, description: '' };
    expect(takenFields({ ...VALID, description: '' }, [noDescription])).toEqual([]);
  });
});

describe('a name from a label', () => {
  test.each([
    ['Auction Manager', 'auction.manager'],
    ['  Auction   Manager 2 ', 'auction.manager'],
    ['Buyers & Sellers (north)', 'buyers.sellers.north'],
    ['42', ''],
  ])('%s → %s', (label, name) => {
    expect(nameFromLabel(label)).toBe(name);
  });
});

describe('a role and the form', () => {
  test('the form holds the ids of the permissions in a fixed order', () => {
    expect(roleToFormValues(BANKS_ADMIN)).toEqual({
      label: 'Banks Admin',
      name: 'master.data.banks.admin',
      description: 'Manage Banks master data',
      permissions: ['p3', 'p9'],
    });
  });

  test('a copy keeps the permissions and leaves what must be unique to the person', () => {
    expect(copyOf(BANKS_ADMIN)).toEqual({ label: 'Banks Admin copy', permissions: ['p3', 'p9'] });
  });

  test('a creation sends all four', () => {
    expect(roleCreation(VALID)).toEqual(VALID);
  });

  test('a change sends only what was changed, and never the name', () => {
    expect(roleChange(VALID, ['label'])).toEqual({ label: 'Auction Manager' });
    expect(roleChange(VALID, ['permissions', 'description'])).toEqual({
      description: 'Runs the auctions of a day',
      permissions: ['p2', 'p1'],
    });
    expect(roleChange(VALID, ['name'])).toEqual({});
  });

  test('the permissions a change adds and takes away', () => {
    expect(permissionChanges(['p1', 'p2'], ['p2', 'p3'])).toEqual({
      added: ['p3'],
      removed: ['p1'],
    });
  });

  test('the errors come in the order of the fields', () => {
    const errors = orderedErrors({
      permissions: { message: 'Choose at least one permission' },
      label: { message: 'Label is required' },
    });
    expect(errors.map((error) => error.fieldId)).toEqual([
      'role-label-field',
      'role-permissions-field',
    ]);
  });
});
