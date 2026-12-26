import type { Permission } from '@oxneer/api';

import {
  permissionChange,
  permissionRules,
  permissionToFormValues,
  type PermissionFormValues,
} from '../permission-form';

const SAVED: PermissionFormValues = {
  label: 'View Banks',
  description: 'View bank details',
};

const firstMessages = (values: PermissionFormValues) => {
  const read = permissionRules.safeParse(values);
  if (read.success) return {};
  const messages: Record<string, string> = {};
  for (const issue of read.error.issues) messages[String(issue.path[0])] ??= issue.message;
  return messages;
};

describe('the rules of a permission', () => {
  test('a label and a description of three characters and more pass', () => {
    expect(firstMessages(SAVED)).toEqual({});
  });

  test('both are required', () => {
    expect(firstMessages({ label: ' ', description: '' })).toEqual({
      label: 'Label is required',
      description: 'Description is required',
    });
  });

  test('a label takes no character the backend refuses', () => {
    expect(firstMessages({ ...SAVED, label: 'View banks!' }).label).toMatch(/only$/);
    expect(firstMessages({ ...SAVED, label: 'Banks (all), A/B & more - v2_x.' })).toEqual({});
  });

  test('an apostrophe is refused: a role takes one in its label, a permission does not', () => {
    expect(firstMessages({ ...SAVED, label: "Buyer's banks" }).label).toMatch(/only$/);
  });

  test('the texts are saved without the spaces around them', () => {
    expect(permissionRules.parse({ ...SAVED, label: ' View Banks  ' }).label).toBe('View Banks');
  });
});

describe('a permission and the form', () => {
  const permission: Permission = {
    id: 'p1',
    name: 'master.data.banks.read',
    implied: [],
    ...SAVED,
  };

  test('the form holds the label and the description, and nothing of the name', () => {
    expect(permissionToFormValues(permission)).toEqual(SAVED);
  });

  test('a change sends only what differs from the saved permission', () => {
    expect(permissionChange({ ...SAVED, label: 'See banks' }, SAVED)).toEqual({
      label: 'See banks',
    });
    expect(permissionChange({ label: 'See banks', description: 'All of them' }, SAVED)).toEqual({
      label: 'See banks',
      description: 'All of them',
    });
    expect(permissionChange(SAVED, SAVED)).toEqual({});
  });
});
