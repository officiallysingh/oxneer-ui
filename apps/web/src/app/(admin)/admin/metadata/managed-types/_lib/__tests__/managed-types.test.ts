import { P, type Permission, type Viewer } from '@/lib/permissions';

import { isOffered } from '../../../_lib/actions';
import { deleteConsequence, KINDS, managedTypeHref, revisionLabel } from '../kinds';
import { managedTypeActions, mayAddManagedType } from '../managed-type-actions';
import { managedTypesQuery } from '../managed-types-list';

const viewerWith = (...held: Permission[]) =>
  ({ can: (permission: Permission) => held.includes(permission) }) as Viewer;

describe('the actions on a managed type', () => {
  test('who may only read is offered nothing', () => {
    const reader = viewerWith(P.managedTypes.read);

    expect(mayAddManagedType(reader)).toBe(false);
    expect(managedTypeActions(reader)).toEqual([]);
  });

  test('each permission brings its own action', () => {
    expect(mayAddManagedType(viewerWith(P.managedTypes.create))).toBe(true);
    expect(isOffered(managedTypeActions(viewerWith(P.managedTypes.update)), 'edit')).toBe(true);
    expect(isOffered(managedTypeActions(viewerWith(P.managedTypes.update)), 'delete')).toBe(false);
    expect(isOffered(managedTypeActions(viewerWith(P.managedTypes.delete)), 'delete')).toBe(true);
  });

  test('a duplicate is a new type: it takes the permission to create, not the one to change', () => {
    const offered = (permission: Permission) =>
      isOffered(managedTypeActions(viewerWith(permission)), 'duplicate');

    expect(offered(P.managedTypes.create)).toBe(true);
    expect(offered(P.managedTypes.update)).toBe(false);
  });
});

describe('the list of a kind', () => {
  test('asks for the backend’s kind, a page of twenty by name', () => {
    expect(managedTypesQuery('FORM', '', 2)).toEqual({
      type: 'FORM',
      page: 2,
      size: 20,
      sort: ['name,asc'],
    });
  });

  test('sends each typed word as a phrase of its own', () => {
    expect(managedTypesQuery('CATALOGUE', '  mobile   phones ', 0)).toMatchObject({
      type: 'CATALOGUE',
      phrases: ['mobile', 'phones'],
    });
  });
});

describe('the words of a kind', () => {
  test('each kind has routes of its own', () => {
    expect(managedTypeHref('CATALOGUE')).toMatchObject({
      list: '/admin/metadata/listing-catalogs',
      new: '/admin/metadata/listing-catalogs/new',
    });
    expect(managedTypeHref('FORM').edit('t1')).toBe('/admin/metadata/custom-forms/t1/edit');
    expect(KINDS.FORM.title).toBe('Custom forms');
  });

  test('a delete says what happens to a type that is used', () => {
    expect(deleteConsequence('CATALOGUE')).toBe(
      'A catalogue that a listing was saved with is not removed: it is marked deleted, the listings that use it keep working, nothing new can choose it, and its name stays taken. One that was never used is deleted for good.',
    );
    expect(deleteConsequence('FORM')).toContain(
      'A form that an auction step was saved with is not removed',
    );
  });

  test('a duplicate opens the form that creates, naming the type it begins from', () => {
    expect(managedTypeHref('FORM').duplicate('t1')).toBe(
      '/admin/metadata/custom-forms/new?from=t1',
    );
  });

  test('a revision is called by its number', () => {
    expect(revisionLabel(3)).toBe('Revision 3');
  });
});
