import type { Role } from '@oxneer/api';

import { rolesToShow } from '../roles-list';

const role = (name: string, label: string, description: string, permissions: number): Role => ({
  id: name,
  name,
  label,
  description,
  permissions: Array.from({ length: permissions }, (_, index) => ({
    id: `${name}-${index}`,
    name: `${name}.${index}`,
    label: '',
    description: '',
    implied: [],
  })),
});

const BANKS = role('master.data.banks.admin', 'Banks Admin', 'Manage Banks master data', 4);
const AUCTIONS = role('auctions.admin', 'Auctions Admin', 'Runs auctions', 20);
const READER = role('zz.reader', 'Reader', 'Looks at the banks', 1);
const ALL = [BANKS, AUCTIONS, READER];

const labelsOf = (roles: Role[]) => roles.map((shown) => shown.label);

describe('the roles to show', () => {
  test('by label, when nothing is typed', () => {
    expect(labelsOf(rolesToShow(ALL, '', 'label'))).toEqual([
      'Auctions Admin',
      'Banks Admin',
      'Reader',
    ]);
  });

  test('the search looks at the label, the name and the description, whatever the case', () => {
    expect(labelsOf(rolesToShow(ALL, ' BANKS ', 'label'))).toEqual(['Banks Admin', 'Reader']);
    expect(labelsOf(rolesToShow(ALL, 'zz.', 'label'))).toEqual(['Reader']);
    expect(rolesToShow(ALL, 'nothing like it', 'label')).toEqual([]);
  });

  test('by the number of permissions, the most first', () => {
    expect(labelsOf(rolesToShow(ALL, '', 'permissions'))).toEqual([
      'Auctions Admin',
      'Banks Admin',
      'Reader',
    ]);
  });

  test('by name', () => {
    expect(labelsOf(rolesToShow(ALL, '', 'name'))).toEqual([
      'Auctions Admin',
      'Banks Admin',
      'Reader',
    ]);
    expect(rolesToShow([READER, BANKS], '', 'name')[0]).toBe(BANKS);
  });

  test('the list it was given stays as it was', () => {
    const given = [READER, BANKS];
    rolesToShow(given, '', 'label');
    expect(given).toEqual([READER, BANKS]);
  });
});
