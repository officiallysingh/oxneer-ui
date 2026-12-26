import { P, type Permission, type Viewer } from '@/lib/permissions';

import { isOffered } from '../../../_lib/actions';
import { componentActions, mayAddComponent } from '../component-actions';

const viewerWith = (...held: Permission[]) =>
  ({ can: (permission: Permission) => held.includes(permission) }) as Viewer;

test('who may only read is offered nothing', () => {
  const reader = viewerWith(P.components.read);

  expect(mayAddComponent(reader)).toBe(false);
  expect(componentActions(reader)).toEqual([]);
});

test('each permission brings its own action', () => {
  expect(mayAddComponent(viewerWith(P.components.create))).toBe(true);
  expect(isOffered(componentActions(viewerWith(P.components.update)), 'edit')).toBe(true);
  expect(isOffered(componentActions(viewerWith(P.components.update)), 'delete')).toBe(false);
  expect(isOffered(componentActions(viewerWith(P.components.delete)), 'delete')).toBe(true);
});
