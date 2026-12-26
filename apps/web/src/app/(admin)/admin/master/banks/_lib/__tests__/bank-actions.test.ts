import { P, type Permission, type Viewer } from '@/lib/permissions';

import { bankActions, deleteWarning, isOffered, mayAddBank } from '../bank-actions';

const viewerWith = (...held: Permission[]) =>
  ({ can: (permission: Permission) => held.includes(permission) }) as Viewer;

test('who may only read is offered nothing', () => {
  const reader = viewerWith(P.banks.read);

  expect(mayAddBank(reader)).toBe(false);
  expect(bankActions(reader)).toEqual([]);
});

test('each permission brings its own action', () => {
  expect(mayAddBank(viewerWith(P.banks.create))).toBe(true);
  expect(bankActions(viewerWith(P.banks.create))).toEqual([]);
  expect(isOffered(bankActions(viewerWith(P.banks.update)), 'edit')).toBe(true);
  expect(isOffered(bankActions(viewerWith(P.banks.update)), 'delete')).toBe(false);
  expect(isOffered(bankActions(viewerWith(P.banks.delete)), 'delete')).toBe(true);
});

test('a delete warns of the accounts at the bank, which nothing checks', () => {
  expect(deleteWarning({ id: 'b1', name: 'HDFC Bank', ifscPrefix: 'HDFC' })).toBe(
    'HDFC Bank is deleted for good. Delete only a bank that no saved account is at: nothing checks it, and a person with an account at a deleted bank can no longer open their bank accounts.',
  );
});
