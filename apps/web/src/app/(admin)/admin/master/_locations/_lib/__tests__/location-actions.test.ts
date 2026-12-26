import { P, type Permission, type Viewer } from '@/lib/permissions';

import {
  areaActions,
  cityActions,
  deleteWarning,
  isOffered,
  mayAdd,
  stateActions,
} from '../location-actions';
import { areaRowOf, cityRowOf, stateRowOf } from '../location-rows';

const viewerWith = (...held: Permission[]) =>
  ({ can: (permission: Permission) => held.includes(permission) }) as Viewer;

const offered = (actions: { action: string }[]) => actions.map((state) => state.action);

test('who may only read is offered nothing', () => {
  const reader = viewerWith(P.locations.read);

  expect(mayAdd(reader)).toBe(false);
  expect(stateActions(reader)).toEqual([]);
  expect(cityActions(reader)).toEqual([]);
  expect(areaActions(reader)).toEqual([]);
});

test('each permission brings its own action, on every level', () => {
  expect(offered(stateActions(viewerWith(P.locations.create)))).toEqual(['addCity']);
  expect(offered(cityActions(viewerWith(P.locations.create)))).toEqual(['addArea']);
  expect(offered(areaActions(viewerWith(P.locations.create)))).toEqual([]);
  expect(offered(stateActions(viewerWith(P.locations.update)))).toEqual(['edit']);
  expect(offered(areaActions(viewerWith(P.locations.update, P.locations.delete)))).toEqual([
    'edit',
    'delete',
  ]);
  expect(mayAdd(viewerWith(P.locations.create))).toBe(true);
});

test('isOffered asks the table', () => {
  const actions = cityActions(viewerWith(P.locations.delete));

  expect(isOffered(actions, 'delete')).toBe(true);
  expect(isOffered(actions, 'edit')).toBe(false);
});

test('a delete says what goes with it', () => {
  const state = stateRowOf({ id: 's1', code: 'MH', name: 'Maharashtra' });
  const city = cityRowOf({ id: 'c1', name: 'Pune' }, state);
  const area = areaRowOf({ id: 'a1', name: 'Aundh', pinCode: '411007' }, city);

  expect(deleteWarning({ kind: 'state', row: state })).toBe(
    'Maharashtra is deleted for good, with all its cities and their areas.',
  );
  expect(deleteWarning({ kind: 'city', row: city })).toBe(
    'Pune is deleted for good, with all its areas.',
  );
  expect(deleteWarning({ kind: 'area', row: area })).toBe('Aundh is deleted for good.');
});
