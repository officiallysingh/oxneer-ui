/**
 * The UI's own property model of before, for the screens that still read it: the catalogue and
 * form builders (track 50), the listing form (track 50) and the auction wizard's review (track 20).
 * Deleted with the last of them (T00-90). New code reads a definition through `./definition`.
 */
import type { DataTypeName, PropertyDefinition, PropertyRule } from '@oxneer/api';
import type { PropertyDef, PropertyType, ValidatorDef } from '@oxneer/api/legacy';

import { KIND_OF_DATA_TYPE, type PropertyShape } from './definition';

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

export function isListType(type: PropertyType | string | undefined): boolean {
  return type === 'LIST_PROPERTY' || type === 'SET_PROPERTY';
}

/** The name of a data type, written as the name alone (a builder screen) or as a pair (an answer). */
export function resolveDataType(dataType: unknown): string {
  if (typeof dataType === 'string') return dataType;
  if (typeof dataType === 'object' && dataType !== null) return Object.keys(dataType)[0] ?? '';
  return '';
}

/**
 * An old property as a definition of the backend's model, so that the old screens render through
 * the same form fields: a composite's children (`value`) become a group's `properties`, a list's
 * children its item's. A data type the backend no longer has is shown as text.
 */
export function definitionOfLegacy(property: PropertyDef): PropertyDefinition {
  const children = (property.value ?? []).map(definitionOfLegacy);
  const base = {
    name: property.name,
    label: property.label,
    attributes: property.attributes,
    required: property.required,
  };
  const shape = shapeOfLegacyType(property.type);

  if (shape === 'GROUP') return { ...base, dataType: labelled('GROUP'), properties: children };
  if (shape === 'LIST') {
    const items =
      children.length > 0
        ? { dataType: labelled('GROUP'), properties: children }
        : { dataType: labelled(dataTypeOfLegacy(property.dataType)) };
    return { ...base, dataType: labelled('LIST'), items };
  }
  return {
    ...base,
    dataType: labelled(dataTypeOfLegacy(property.dataType)),
    validators: (property.validators ?? []).map(ruleOfLegacy),
  };
}

function dataTypeOfLegacy(dataType: unknown): DataTypeName {
  // An answer of the backend writes the data type as a pair, a builder screen as the name alone.
  const name = typeof dataType === 'string' ? dataType : Object.keys(dataType ?? {})[0];
  const isOfTheBackend = name !== undefined && name !== 'GROUP' && name !== 'LIST';
  return isOfTheBackend && name in KIND_OF_DATA_TYPE ? (name as DataTypeName) : 'STRING';
}

// The old rule carries the same parts under the same names; only its `type` was the name alone.
function ruleOfLegacy(rule: ValidatorDef): PropertyRule {
  const { type, message, ...carried } = rule;
  return { ...carried, type: { [type]: type }, message: message ?? '' } as unknown as PropertyRule;
}

function labelled(name: DataTypeName): PropertyDefinition['dataType'] {
  return { [name]: name } as unknown as PropertyDefinition['dataType'];
}
