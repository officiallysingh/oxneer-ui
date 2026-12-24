/**
 * The values of a record of a definition, as a form holds them and as the backend takes them:
 * a map by property name, with a map again for a group and an array for a list.
 *
 *     { occupation: 'Trader', company: { name: 'Acme', size: 40 }, brands: ['Apple', 'Nokia'] }
 *
 * The backend names what it refuses by the same path: `company.name`, `brands[1]`.
 */
import type { DataTypeName, FieldViolation, PropertyDefinition } from '@oxneer/api';

import {
  dataTypeOf,
  isGroup,
  itemOf,
  kindOf,
  propertiesOf,
  type ValueDefinition,
} from './definition';

export type PropertyValues = Record<string, unknown>;

/** The backend's sentence for each refused property, by the property's path. */
export type PropertyErrors = Readonly<Record<string, string>>;

/** Between the sentences of one property, when the backend sends more than one. */
const BETWEEN_MESSAGES = ' · ';

/** Money: kept as it was typed, digit for digit ("79900.50"), never as a binary fraction. */
const EXACT_DECIMALS: readonly DataTypeName[] = ['BIG_DECIMAL'];
const FLOATING_NUMBERS: readonly DataTypeName[] = ['FLOAT', 'DOUBLE'];

const HEX_COLOUR = /^#[0-9a-f]{6}$/i;
/** What a colour input shows before a colour is picked: it cannot be empty. */
const NO_COLOUR_YET = '#000000';

/** The path of a property under its group or its list entry: `company.name`. */
export function pathOf(parentPath: string | null, name: string): string {
  return parentPath ? `${parentPath}.${name}` : name;
}

/** The path of one entry of a list: `brands[1]`. */
export function itemPathOf(listPath: string, index: number): string {
  return `${listPath}[${index}]`;
}

/**
 * The values with the value at a path changed: `company.contact.name`, `accessories[0].name`.
 * Nothing else is touched, and nothing is changed in place. A write into a list entry that is
 * no longer there (it was removed while an upload ran) changes nothing.
 */
export function withValueAt(values: PropertyValues, path: string, value: unknown): PropertyValues {
  return asMap(changedAt(values, stepsOf(path), value));
}

/** The steps of a path: a name for a property, a number for a list entry. */
function stepsOf(path: string): (string | number)[] {
  return Array.from(path.matchAll(/([^.[\]]+)|\[(\d+)\]/g), (step) =>
    step[2] === undefined ? (step[1] as string) : Number(step[2]),
  );
}

function changedAt(container: unknown, steps: (string | number)[], value: unknown): unknown {
  const [step, ...deeper] = steps;
  if (step === undefined) return value;
  if (typeof step === 'number') {
    const list = asList(container);
    if (step >= list.length) return container;
    return list.map((entry, index) => (index === step ? changedAt(entry, deeper, value) : entry));
  }
  const map = asMap(container);
  return { ...map, [step]: changedAt(map[step], deeper, value) };
}

/** Nothing was entered: no value, or an empty text. A `false` and a `0` are values. */
export function isBlank(value: unknown): boolean {
  return value === undefined || value === null || value === '';
}

export function asMap(value: unknown): PropertyValues {
  const isMap = typeof value === 'object' && value !== null && !Array.isArray(value);
  return isMap ? (value as PropertyValues) : {};
}

export function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** A value as the text an input shows. A map or a list has no text. */
export function textOf(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

/** A yes/no value, also where an older record kept it as text. Undefined while nothing is chosen. */
export function yesNoOf(value: unknown): boolean | undefined {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return undefined;
}

/** What a colour input can show for a text: the text if it is a colour, else black. */
export function colourInputValueOf(text: string): string {
  return HEX_COLOUR.test(text) ? text : NO_COLOUR_YET;
}

/**
 * What a number field keeps for the text typed into it. A number, where JavaScript holds it
 * exactly as typed; the text itself (the backend reads either) for money, for a whole number
 * too large for JavaScript, and while the number is still being typed ("3.").
 */
export function numberValueOf(dataType: DataTypeName, typed: string): number | string | undefined {
  const text = typed.trim();
  if (text === '') return undefined;
  if (EXACT_DECIMALS.includes(dataType)) return text;
  const number = Number(text);
  const isHeldExactly = FLOATING_NUMBERS.includes(dataType)
    ? Number.isFinite(number)
    : Number.isSafeInteger(number);
  return isHeldExactly && String(number) === text ? number : text;
}

/** What a new record starts with: each property's default value, inside groups too. */
export function initialValuesOf(properties: PropertyDefinition[]): PropertyValues {
  const values: PropertyValues = {};
  for (const property of properties) {
    const initial = initialValueOf(property);
    if (initial !== undefined) values[property.name] = initial;
  }
  return values;
}

function initialValueOf(property: PropertyDefinition): unknown {
  if (!isGroup(property)) return property.defaultValue ?? undefined;
  const ofGroup = initialValuesOf(propertiesOf(property));
  return Object.keys(ofGroup).length > 0 ? ofGroup : undefined;
}

/**
 * The values as the backend takes them. What was left empty is left out, at any depth: the
 * backend reads an empty text as a wrong number or date, and a missing value as none. A key the
 * definition does not have is left out too, since the backend refuses it. A list is always
 * sent, empty when it has no entry.
 *
 * The entries of a list all stay, also an empty one, so that the path the backend names
 * (`brands[1]`) is the entry the person sees.
 */
export function valuesToSend(
  properties: PropertyDefinition[],
  values: PropertyValues,
): PropertyValues {
  const sent: PropertyValues = {};
  for (const property of properties) {
    const value = valueToSend(property, values[property.name]);
    if (value !== undefined) sent[property.name] = value;
  }
  return sent;
}

function valueToSend(definition: ValueDefinition, value: unknown): unknown {
  switch (kindOf(definition)) {
    case 'GROUP': {
      const ofGroup = valuesToSend(propertiesOf(definition), asMap(value));
      return Object.keys(ofGroup).length > 0 ? ofGroup : undefined;
    }
    case 'LIST':
      // BF-00-31: a list that is left out is not checked against its smallest size, an empty
      // one is. So every list is sent, also one nobody touched.
      return asList(value).map((item) => itemToSend(definition, item));
    case 'ADDRESS':
    case 'COORDINATES':
      return filledPartsOf(value);
    default:
      return isBlank(value) ? undefined : value;
  }
}

function itemToSend(list: ValueDefinition, item: unknown): unknown {
  const itemDefinition = itemOf(list as PropertyDefinition);
  if (!itemDefinition) return item;
  if (isGroup(itemDefinition)) return valuesToSend(propertiesOf(itemDefinition), asMap(item));
  if (!isBlank(item)) return item;
  // An empty entry: a text's own rule speaks about an empty text; for every other type the
  // backend reads an empty text as a wrong number or date, and says of a null that it is missing.
  return kindOf(itemDefinition) === 'TEXT' ? '' : null;
}

/** An address or coordinates without their empty parts, or nothing when every part is empty. */
function filledPartsOf(value: unknown): PropertyValues | undefined {
  const filled = Object.entries(asMap(value)).filter(([, part]) => !isBlank(part));
  return filled.length > 0 ? Object.fromEntries(filled) : undefined;
}

/**
 * The violations of a refused record by the path of the property each is about, and those that
 * name no property, for the screen to show another way.
 */
export function propertyErrorsOf(violations: readonly FieldViolation[]): {
  errors: Record<string, string>;
  withoutProperty: FieldViolation[];
} {
  const messagesOfPath = new Map<string, string[]>();
  const withoutProperty: FieldViolation[] = [];
  for (const violation of violations) {
    if (violation.field === null) {
      withoutProperty.push(violation);
      continue;
    }
    const messages = messagesOfPath.get(violation.field) ?? [];
    if (!messages.includes(violation.message)) messages.push(violation.message);
    messagesOfPath.set(violation.field, messages);
  }
  const errors: Record<string, string> = {};
  for (const [path, messages] of messagesOfPath) errors[path] = messages.join(BETWEEN_MESSAGES);
  return { errors, withoutProperty };
}

/** Whether the property at the path, or anything inside it, was refused. */
export function hasErrorAt(errors: PropertyErrors, path: string): boolean {
  return Object.keys(errors).some(
    (refused) =>
      refused === path || refused.startsWith(`${path}.`) || refused.startsWith(`${path}[`),
  );
}

/**
 * Every path a form of these properties shows a field at, for these values: the properties, the
 * properties of each group, and the entries of each list as far as the values have them.
 */
export function fieldPathsOf(
  properties: PropertyDefinition[],
  values: PropertyValues,
  parentPath: string | null = null,
): Set<string> {
  const paths = new Set<string>();
  for (const property of properties) {
    const path = pathOf(parentPath, property.name);
    addPathsOf(paths, property, values[property.name], path);
  }
  return paths;
}

function addPathsOf(paths: Set<string>, definition: ValueDefinition, value: unknown, path: string) {
  paths.add(path);
  if (isGroup(definition)) {
    for (const inner of fieldPathsOf(propertiesOf(definition), asMap(value), path))
      paths.add(inner);
    return;
  }
  const itemDefinition =
    dataTypeOf(definition) === 'LIST' ? itemOf(definition as PropertyDefinition) : null;
  if (!itemDefinition) return;
  asList(value).forEach((item, index) => {
    addPathsOf(paths, itemDefinition, item, itemPathOf(path, index));
  });
}

/** The errors at paths the form shows no field at (a key the definition does not have). */
export function errorsWithoutField(
  errors: PropertyErrors,
  properties: PropertyDefinition[],
  values: PropertyValues,
): string[] {
  const shown = fieldPathsOf(properties, values);
  return Object.entries(errors)
    .filter(([path]) => !shown.has(path))
    .map(([, message]) => message);
}
