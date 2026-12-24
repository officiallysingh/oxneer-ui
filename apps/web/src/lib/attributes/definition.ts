/**
 * Reading a definition as the backend gives it: what a property is, what it holds and what it
 * requires. A definition is the list of properties of a form or of a listing's catalogue; the
 * values of a record are a map by property name, nested the same way.
 *
 * The model is the backend's and nothing is converted: a `GROUP` has `properties`, a `LIST` has
 * `items`, and every other data type is one value.
 */
import {
  isKind,
  nameOf,
  type DataTypeName,
  type ItemDefinition,
  type PropertyDefinition,
  type PropertyOption,
  type PropertyRule,
  type PropertyRuleName,
} from '@oxneer/api';

/** A property, or the item of a list: each says what one value is. */
export type ValueDefinition = PropertyDefinition | ItemDefinition;

/** What an input of the property has to be. Several data types are one kind of input. */
export type PropertyKind =
  | 'TEXT'
  | 'WHOLE_NUMBER'
  | 'DECIMAL'
  | 'YES_NO'
  | 'CALENDAR'
  | 'TIME_SPAN'
  | 'FILE'
  | 'COORDINATES'
  | 'ADDRESS'
  | 'GROUP'
  | 'LIST';

/** Every data type of the backend with its kind, in the order `GET /meta-data/model/data-types` answers. */
export const KIND_OF_DATA_TYPE = {
  BOOLEAN: 'YES_NO',
  BYTE: 'WHOLE_NUMBER',
  SHORT: 'WHOLE_NUMBER',
  INTEGER: 'WHOLE_NUMBER',
  LONG: 'WHOLE_NUMBER',
  BIG_INTEGER: 'WHOLE_NUMBER',
  FLOAT: 'DECIMAL',
  DOUBLE: 'DECIMAL',
  BIG_DECIMAL: 'DECIMAL',
  STRING: 'TEXT',
  YEAR: 'CALENDAR',
  MONTH: 'CALENDAR',
  DAY_OF_WEEK: 'CALENDAR',
  YEAR_MONTH: 'CALENDAR',
  LOCAL_DATE: 'CALENDAR',
  LOCAL_TIME: 'CALENDAR',
  LOCAL_DATE_TIME: 'CALENDAR',
  OFFSET_TIME: 'CALENDAR',
  OFFSET_DATE_TIME: 'CALENDAR',
  DURATION: 'TIME_SPAN',
  PERIOD: 'TIME_SPAN',
  FILE: 'FILE',
  COORDINATES: 'COORDINATES',
  ADDRESS: 'ADDRESS',
  GROUP: 'GROUP',
  LIST: 'LIST',
} as const satisfies Record<DataTypeName, PropertyKind>;

/**
 * How a property holds its value: one value, a map of its properties' values, or an array of its
 * items' values. The attribute protocol says per key which shapes it applies to.
 */
export type PropertyShape = 'VALUE' | 'GROUP' | 'LIST';

/** A rule of one of these makes a value required. A group never is; its properties may be. */
const REQUIRING_RULES: readonly PropertyRuleName[] = ['NOT_NULL', 'NOT_EMPTY', 'NOT_BLANK'];

export function dataTypeOf(definition: ValueDefinition): DataTypeName {
  return nameOf(definition.dataType);
}

export function kindOf(definition: ValueDefinition): PropertyKind {
  return KIND_OF_DATA_TYPE[dataTypeOf(definition)];
}

export function isGroup(definition: ValueDefinition): boolean {
  return dataTypeOf(definition) === 'GROUP';
}

export function isList(definition: ValueDefinition): boolean {
  return dataTypeOf(definition) === 'LIST';
}

export function shapeOf(definition: ValueDefinition): PropertyShape {
  if (isGroup(definition)) return 'GROUP';
  if (isList(definition)) return 'LIST';
  return 'VALUE';
}

/** The properties of a group, or of each item of a list of groups. None for any other data type. */
export function propertiesOf(definition: ValueDefinition): PropertyDefinition[] {
  return definition.properties ?? [];
}

/** What each item of a list is. Null for any other data type. */
export function itemOf(definition: PropertyDefinition): ItemDefinition | null {
  if (!isList(definition)) return null;
  return definition.items ?? null;
}

export function rulesOf(definition: ValueDefinition): PropertyRule[] {
  return definition.validators ?? [];
}

/** The rule of that name with what it carries (`min`, `max`, `regex`, `options`), if the property has one. */
export function ruleOf<Name extends PropertyRuleName>(definition: ValueDefinition, name: Name) {
  for (const rule of rulesOf(definition)) {
    if (isKind(rule, name)) return rule;
  }
  return undefined;
}

/**
 * An answer says it in `required`. A definition still being written on a screen has no `required`
 * yet, so its rules say it.
 */
export function isRequired(definition: ValueDefinition): boolean {
  if (typeof definition.required === 'boolean') return definition.required;
  return rulesOf(definition).some((rule) => REQUIRING_RULES.includes(nameOf(rule.type)));
}

/** The values to choose from, with their labels, when a `ONE_OF` rule names them. Else null. */
export function optionsOf(definition: ValueDefinition): PropertyOption[] | null {
  return ruleOf(definition, 'ONE_OF')?.options ?? null;
}
