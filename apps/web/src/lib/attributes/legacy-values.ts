/**
 * The values of a record as the UI kept them before: read out of `embedded.properties`, written
 * as `pathWiseState`. The backend takes and answers `properties: {typeId, revision, values}`
 * (`valuesToSend` in `./form-values`); the screens that still hold the old shape (the listing
 * screens of track 50, the participant's form step of track 40) read it here until they are
 * rebuilt. Deleted with the last of them (T00-90).
 */
import type { ManagedTypeVM, PropertyDef, PropertyType } from '@oxneer/api/legacy';

import { isListType } from './legacy';

// ── Read: `embedded.properties` ────────────────────────────────────────────────

/** Shape of `listing.embedded.properties` returned by the API. */
export interface EmbeddedProp {
  type?: string;
  name?: string;
  label?: string;
  dataType?: unknown;
  value?: unknown;
}

function isEmbeddedPropArray(v: unknown): v is EmbeddedProp[] {
  return (
    Array.isArray(v) &&
    v.length > 0 &&
    v.every((x) => typeof x === 'object' && x !== null && 'name' in x && 'value' in x)
  );
}

function normalizeEmbeddedValue(prop: EmbeddedProp): unknown {
  const v = prop.value;
  if (prop.type === 'COMPOSITE_PROPERTY') {
    return Array.isArray(v) ? embeddedToValues(v as EmbeddedProp[]) : (v ?? {});
  }
  if (isListType(prop.type) && Array.isArray(v)) {
    return v.map((item) => {
      if (isEmbeddedPropArray(item)) return embeddedToValues(item);
      if (typeof item === 'object' && item !== null && 'value' in item && !('name' in item))
        return (item as { value: unknown }).value;
      return item;
    });
  }
  return v;
}

/** `[{ name, value }]` (recursively) → `{ name: value }`, the same shape the form edits. */
export function embeddedToValues(props: EmbeddedProp[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const p of props) {
    if (p.name) out[p.name] = normalizeEmbeddedValue(p);
  }
  return out;
}

/** Fallback definitions when the managed type can't be loaded (no attributes). */
function defsFromEmbedded(props: EmbeddedProp[]): PropertyDef[] {
  return props
    .filter((p) => p.name)
    .map((p) => ({
      type: (p.type ?? 'SIMPLE_PROPERTY') as PropertyType,
      name: p.name!,
      label: p.label ?? p.name!,
      dataType: p.dataType as PropertyDef['dataType'],
      value:
        p.type === 'COMPOSITE_PROPERTY' && Array.isArray(p.value)
          ? defsFromEmbedded(p.value as EmbeddedProp[])
          : undefined,
    }));
}

/** Managed-type defs first (they carry attributes), then any extra embedded props. */
export function mergeDefs(defs: PropertyDef[], embedded: EmbeddedProp[]): PropertyDef[] {
  const known = new Set(defs.map((d) => d.name));
  return [...defs, ...defsFromEmbedded(embedded.filter((p) => p.name && !known.has(p.name)))];
}

// ── Written: `pathWiseState` ────────────────────────────────────────────────────

const INTEGER_DATA_TYPES = new Set(['BYTE', 'SHORT', 'INTEGER', 'LONG', 'BIG_INTEGER']);

const DECIMAL_DATA_TYPES = new Set(['FLOAT', 'DOUBLE', 'BIG_DECIMAL']);
const BOOLEAN_DATA_TYPES = new Set(['BOOLEAN']);

function isEmptyValue(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'object') return Object.keys(value as Record<string, unknown>).length === 0;
  return false;
}

function normalizeValue(prop: PropertyDef, value: unknown): unknown {
  if (isEmptyValue(value)) return undefined;

  if (BOOLEAN_DATA_TYPES.has(prop.dataType)) {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') return value === 'true';
    if (typeof value === 'number') return value !== 0;
  }

  if (INTEGER_DATA_TYPES.has(prop.dataType)) {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const parsed = Number.parseInt(value, 10);
      return Number.isFinite(parsed) ? parsed : value;
    }
  }

  if (DECIMAL_DATA_TYPES.has(prop.dataType)) {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const parsed = Number.parseFloat(value);
      return Number.isFinite(parsed) ? parsed : value;
    }
  }

  return value;
}

function flattenProperties(
  props: PropertyDef[],
  values: Record<string, unknown>,
  prefix: string,
  out: Record<string, unknown>,
) {
  props.forEach((prop) => {
    const fieldKey = prefix ? `${prefix}.${prop.name}` : prop.name;
    const rawValue = values[prop.name];

    if (prop.type === 'COMPOSITE_PROPERTY') {
      const childValues =
        rawValue && typeof rawValue === 'object' && !Array.isArray(rawValue)
          ? (rawValue as Record<string, unknown>)
          : {};

      if (Array.isArray(prop.value)) {
        flattenProperties(prop.value, childValues, fieldKey, out);
      }
      return;
    }

    if (prop.type === 'LIST_PROPERTY' || prop.type === 'SET_PROPERTY') {
      const listValue = Array.isArray(rawValue) ? rawValue : [];
      if (listValue.length > 0) {
        out[fieldKey] = listValue;
      }
      return;
    }

    const normalized = normalizeValue(prop, rawValue);
    if (normalized !== undefined) {
      out[fieldKey] = normalized;
    }
  });
}

export function buildPathWiseState(
  values: Record<string, unknown>,
  managedType: ManagedTypeVM | null | undefined,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};

  if (!managedType?.properties?.length) {
    return payload;
  }

  flattenProperties(managedType.properties, values, '', payload);
  return payload;
}
