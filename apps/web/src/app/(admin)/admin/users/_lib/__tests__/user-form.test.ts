import type { User } from '@oxneer/api';

import {
  NEW_USER,
  newUserRules,
  orderedErrors,
  suggestUsernames,
  userChange,
  userChangeRules,
  userCreation,
  userToFormValues,
  type UserFormValues,
} from '../user-form';

const ASHA: User = {
  id: 'u1',
  username: 'asha.rao',
  emailId: 'asha@example.com',
  firstName: 'Asha',
  lastName: 'Rao',
  mobileNo: '9876543210',
  profilePictureUrl: '/api/v1/users/asha.rao/profile-picture?v=1',
  enabled: true,
  accountNonLocked: false,
  accountNonExpired: true,
  credentialsNonExpired: true,
  emailIdVerified: true,
  mobileNoVerified: true,
  promptChangePassword: false,
  roles: [
    { id: 'role-b', name: 'b', label: 'B', description: '' },
    { id: 'role-a', name: 'a', label: 'A', description: '' },
  ],
  permissions: [{ id: 'permission-1', name: 'p', label: 'P', description: '', implied: [] }],
};

const HELD = userToFormValues(ASHA);

function messagesOf(rules: ReturnType<typeof userChangeRules>, values: UserFormValues) {
  const result = rules.safeParse(values);
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
}

describe('userToFormValues', () => {
  it('fills the form from the user, the ids of roles and permissions in a fixed order', () => {
    expect(HELD).toEqual({
      username: 'asha.rao',
      firstName: 'Asha',
      lastName: 'Rao',
      emailId: 'asha@example.com',
      mobileNo: '9876543210',
      profilePicture: null,
      enabled: true,
      accountNonLocked: false,
      mobileNoVerified: true,
      promptChangePassword: false,
      roles: ['role-a', 'role-b'],
      permissions: ['permission-1'],
    });
  });

  it('writes what the user does not have as empty', () => {
    const values = userToFormValues({ ...ASHA, firstName: null, mobileNo: null, roles: null });

    expect(values.firstName).toBe('');
    expect(values.mobileNo).toBe('');
    expect(values.roles).toEqual([]);
  });
});

describe('userChange', () => {
  it('sends only what was changed', () => {
    const values = { ...HELD, firstName: 'Anika', enabled: false };

    expect(userChange(values, ['firstName', 'enabled'])).toEqual({
      firstName: 'Anika',
      enabled: false,
    });
  });

  it('unlocks with the backend’s own field, and never sends a lock', () => {
    expect(userChange({ ...HELD, accountNonLocked: true }, ['accountNonLocked'])).toEqual({
      unlock: true,
    });
    expect(userChange({ ...HELD, accountNonLocked: false }, ['accountNonLocked'])).toEqual({});
  });

  it('asks for a password change with the backend’s own field', () => {
    expect(userChange({ ...HELD, promptChangePassword: true }, ['promptChangePassword'])).toEqual({
      promptChangePassword: true,
    });
  });

  it('sends a new picture, and an empty text to take the picture away', () => {
    expect(
      userChange({ ...HELD, profilePicture: 'data:image/png;base64,AA' }, ['profilePicture']),
    ).toEqual({
      profilePicture: 'data:image/png;base64,AA',
    });
    expect(userChange({ ...HELD, profilePicture: '' }, ['profilePicture'])).toEqual({
      profilePicture: '',
    });
  });

  it('sends roles and permissions only when they were changed', () => {
    expect(userChange({ ...HELD, lastName: 'Rau' }, ['lastName'])).not.toHaveProperty('roles');
    expect(userChange({ ...HELD, roles: ['role-a'] }, ['roles'])).toEqual({ roles: ['role-a'] });
  });

  it('never sends the username', () => {
    expect(userChange({ ...HELD, username: 'other' }, ['username'])).toEqual({});
  });
});

describe('userCreation', () => {
  const FILLED: UserFormValues = {
    ...NEW_USER,
    username: 'asha.rao',
    firstName: 'Asha',
    lastName: 'Rao',
    emailId: 'asha@example.com',
    roles: ['role-a'],
    permissions: ['permission-1'],
  };

  it('sends what the creation takes, and no flag it does not know', () => {
    expect(userCreation({ ...FILLED, roles: [], permissions: [] }, true)).toEqual({
      username: 'asha.rao',
      emailId: 'asha@example.com',
      firstName: 'Asha',
      lastName: 'Rao',
      enabled: true,
    });
  });

  it('sends roles and permissions for a viewer who may give them', () => {
    expect(userCreation(FILLED, true)).toMatchObject({
      roles: ['role-a'],
      permissions: ['permission-1'],
    });
  });

  it('leaves them out for anyone else, whose request the backend would refuse', () => {
    const creation = userCreation(FILLED, false);

    expect(creation).not.toHaveProperty('roles');
    expect(creation).not.toHaveProperty('permissions');
  });

  it('sends a mobile number and a picture only when there is one', () => {
    const creation = userCreation(
      { ...FILLED, mobileNo: '9876543210', profilePicture: 'data:image/png;base64,AA' },
      false,
    );

    expect(creation).toMatchObject({
      mobileNo: '9876543210',
      profilePicture: 'data:image/png;base64,AA',
    });
  });
});

describe('the rules of a new user', () => {
  const VALID = {
    ...NEW_USER,
    username: 'asha.rao',
    firstName: 'Asha',
    lastName: 'Rao',
    emailId: 'a@b.co',
  };

  it('take a filled form, and trim what was typed', () => {
    const parsed = newUserRules.parse({ ...VALID, firstName: '  Asha ', emailId: ' a@b.co ' });

    expect(parsed.firstName).toBe('Asha');
    expect(parsed.emailId).toBe('a@b.co');
  });

  it.each([
    ['firstName', '', 'First name is required'],
    ['firstName', 'A', 'First name needs at least 2 letters'],
    ['lastName', 'Ra0', 'Use letters only, with one space between names'],
    ['username', '', 'Username is required'],
    ['username', 'Asha Rao', /^Username must be/],
    ['emailId', '', 'Email is required'],
    ['emailId', 'asha@', 'Enter a valid email, like name@example.com'],
    ['mobileNo', '12345', /mobile number/],
  ] as const)('refuse %s "%s" with a sentence', (field, value, message) => {
    const result = newUserRules.safeParse({ ...VALID, [field]: value });

    expect(result.success).toBe(false);
    const issue = result.error?.issues.find((candidate) => candidate.path[0] === field);
    expect(issue?.message).toMatch(message);
  });

  it('take a form without a mobile number', () => {
    expect(newUserRules.safeParse({ ...VALID, mobileNo: '' }).success).toBe(true);
  });
});

describe('the rules of a change', () => {
  it('take the user as they are saved', () => {
    expect(messagesOf(userChangeRules(HELD), HELD)).toEqual({});
  });

  it('refuse to take away a saved mobile number, the last role and the last permission', () => {
    const values = { ...HELD, mobileNo: '', roles: [], permissions: [] };

    expect(messagesOf(userChangeRules(HELD), values)).toEqual({
      mobileNo: 'A mobile number can be replaced, but not removed',
      roles: 'The last role cannot be removed yet. Choose another role in its place.',
      permissions: 'The last permission cannot be removed yet. Leave one.',
    });
  });

  it('let a user stay without what they never had', () => {
    const held = { ...HELD, mobileNo: '', roles: [], permissions: [] };

    expect(messagesOf(userChangeRules(held), held)).toEqual({});
  });

  it('take a changed mobile number as not verified, as the backend does', () => {
    const changed = userChangeRules(HELD).parse({ ...HELD, mobileNo: '9123456789' });
    const same = userChangeRules(HELD).parse(HELD);

    expect(changed.mobileNoVerified).toBe(false);
    expect(same.mobileNoVerified).toBe(true);
  });

  describe('for a user whose saved details the form would not take today', () => {
    // A name the backend left empty, another with a hyphen and an apostrophe, an old address.
    const held: UserFormValues = {
      ...HELD,
      firstName: '',
      lastName: 'O’Neil-Smith',
      emailId: 'imported',
      mobileNo: '12345',
    };

    it('take a change of something else: what is saved is not this form’s to refuse', () => {
      expect(messagesOf(userChangeRules(held), { ...held, enabled: false })).toEqual({});
      expect(userChangeRules(held).parse({ ...held, enabled: false })).toMatchObject({
        firstName: '',
        lastName: 'O’Neil-Smith',
        enabled: false,
      });
    });

    it('hold a field to its rule once it is changed', () => {
      const values = { ...held, firstName: 'J0hn', lastName: '', emailId: 'still wrong' };
      expect(messagesOf(userChangeRules(held), values)).toEqual({
        firstName: 'Use letters only, with one space between names',
        lastName: 'Last name is required',
        emailId: 'Enter a valid email, like name@example.com',
      });
    });

    it('take a field that is put right, and leave the others as they are saved', () => {
      expect(messagesOf(userChangeRules(held), { ...held, firstName: 'Sean' })).toEqual({});
    });
  });

  it('trim what was typed', () => {
    const changed = userChangeRules(HELD).parse({ ...HELD, firstName: '  Asha Devi ' });
    expect(changed.firstName).toBe('Asha Devi');
  });

  it('do not ask for a username, which a change never sends', () => {
    expect(messagesOf(userChangeRules(HELD), { ...HELD, username: '' })).toEqual({});
  });
});

describe('orderedErrors', () => {
  it('lists the errors in the order of the form, each with the id of its field', () => {
    const errors = orderedErrors({
      mobileNo: { message: 'Bad number' },
      firstName: { message: 'First name is required' },
    });

    expect(errors).toEqual([
      { fieldId: 'user-firstName-field', label: 'First name', message: 'First name is required' },
      { fieldId: 'user-mobileNo-field', label: 'Mobile', message: 'Bad number' },
    ]);
  });
});

describe('suggestUsernames', () => {
  it('builds valid usernames from the name', () => {
    expect(suggestUsernames('Asha', 'Rao')).toEqual(['asha.rao', 'arao', 'ashar', 'asha.r']);
    expect(suggestUsernames('', 'Rao')).toEqual([]);
  });
});
