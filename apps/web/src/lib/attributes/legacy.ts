/**
 * The UI's own property model of before, for the screens that still read it: the catalogue and
 * form builders (track 50), the listing form (track 50) and the auction wizard's review (track 20).
 * Deleted with the last of them (T00-90). New code reads a definition through `./definition`.
 */
import type { PropertyType } from '@oxneer/api/legacy';

import type { PropertyShape } from './definition';

const SHAPE_OF_LEGACY_TYPE: Record<PropertyType, PropertyShape> = {
  SIMPLE_PROPERTY: 'VALUE',
  COMPLEX_PROPERTY: 'VALUE',
  COMPOSITE_PROPERTY: 'GROUP',
  LIST_PROPERTY: 'LIST',
  SET_PROPERTY: 'LIST',
};

/** What the old `type` of a property says in the backend's model. */
export function shapeOfLegacyType(type: PropertyType | undefined): PropertyShape | undefined {
  return type ? SHAPE_OF_LEGACY_TYPE[type] : undefined;
}
