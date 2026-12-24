/** The attribute keys against the shapes of the backend's model, on a definition the backend answered. */
import type { DefinitionRevision, PropertyDefinition } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import { shapeOf } from '../definition';
import { shapeOfLegacyType } from '../legacy';
import {
  ATTRIBUTE_PROTOCOL,
  ATTR_PROTOCOL_MAP,
  inactiveReason,
  keyAppliesTo,
  resolveAttrs,
} from '../protocol';

const catalogue =
  (recordedAnswer('212-definition-catalogue-revision.json').body as DefinitionRevision)
    .properties ?? [];

function named(name: string): PropertyDefinition {
  const property = catalogue.find((candidate) => candidate.name === name);
  if (!property) throw new Error(`The recorded catalogue has no property ${name}`);
  return property;
}

function formProperty(name: string): PropertyDefinition {
  const properties =
    (recordedAnswer('217-definition-form-revision.json').body as DefinitionRevision).properties ??
    [];
  const property = properties.find((candidate) => candidate.name === name);
  if (!property) throw new Error(`The recorded form has no property ${name}`);
  return property;
}

function keyNamed(key: string) {
  const definition = ATTR_PROTOCOL_MAP[key];
  if (!definition) throw new Error(`The protocol has no key ${key}`);
  return definition;
}

describe('resolveAttrs', () => {
  test('keeps the keys of the surface and drops the other surface’s and unknown keys', () => {
    const attrs = { 'form:size': 'lg', 'list:prefix': '#', 'html:min': '1', 'x:custom': 'y' };

    expect(resolveAttrs(attrs, 'form', 'VALUE')).toEqual({ 'form:size': 'lg', 'html:min': '1' });
    expect(resolveAttrs(attrs, 'list', 'VALUE')).toEqual({ 'list:prefix': '#', 'html:min': '1' });
  });

  test('reads the attributes the backend keeps on a recorded property', () => {
    const occupation = formProperty('occupation');

    expect(occupation.attributes).toEqual({ 'html:placeholder': 'For example: Trader' });
    expect(resolveAttrs(occupation.attributes ?? undefined, 'form', shapeOf(occupation))).toEqual({
      'html:placeholder': 'For example: Trader',
    });
  });

  test('drops a key the protocol does not know, although the backend keeps it', () => {
    const brand = named('brand');

    expect(brand.attributes).toEqual({ 'list:order': '1' });
    expect(resolveAttrs(brand.attributes ?? undefined, 'list', shapeOf(brand))).toEqual({});
    expect(inactiveReason('list:order', brand.attributes ?? undefined, shapeOf(brand))).toMatch(
      /Custom/,
    );
  });

  test('applies a showWhen block only while its trigger matches', () => {
    const attrs = { 'list:display': 'text', 'list:badge.color': 'success' };

    expect(resolveAttrs(attrs, 'list', 'VALUE')['list:badge.color']).toBeUndefined();
    expect(
      resolveAttrs({ ...attrs, 'list:display': 'pill' }, 'list', 'VALUE')['list:badge.color'],
    ).toBe('success');
  });

  test('applies the blocks of a group to a GROUP and those of a list to a LIST', () => {
    const attrs = { 'list:list.layout': 'bullets', 'list:composite.layout': 'card' };

    expect(resolveAttrs(attrs, 'list', shapeOf(named('colours')))).toEqual({
      'list:list.layout': 'bullets',
    });
    expect(resolveAttrs(attrs, 'list', shapeOf(named('display')))).toEqual({
      'list:composite.layout': 'card',
    });
    expect(resolveAttrs(attrs, 'list', shapeOf(named('brand')))).toEqual({});
  });

  test('without a shape every key of the surface applies', () => {
    const attrs = { 'list:list.layout': 'bullets', 'list:composite.layout': 'card' };

    expect(resolveAttrs(attrs, 'list')).toEqual(attrs);
  });

  test('nothing stored is nothing resolved, and an empty value is dropped', () => {
    expect(resolveAttrs(undefined, 'form', 'VALUE')).toEqual({});
    expect(resolveAttrs({ 'form:size': '' }, 'form', 'VALUE')).toEqual({});
  });
});

describe('keyAppliesTo', () => {
  test('a key of one value applies to a value and to a list, not to a group', () => {
    const size = keyNamed('form:size');

    expect(keyAppliesTo(size, 'VALUE')).toBe(true);
    expect(keyAppliesTo(size, 'LIST')).toBe(true);
    expect(keyAppliesTo(size, 'GROUP')).toBe(false);
  });

  test('a key of a group applies to a group only, a key of a list to a list only', () => {
    const ofGroup = keyNamed('list:composite.layout');
    const ofList = keyNamed('list:list.layout');

    expect([keyAppliesTo(ofGroup, 'GROUP'), keyAppliesTo(ofGroup, 'LIST')]).toEqual([true, false]);
    expect([keyAppliesTo(ofList, 'LIST'), keyAppliesTo(ofList, 'GROUP')]).toEqual([true, false]);
    expect(keyAppliesTo(ofGroup, 'VALUE')).toBe(false);
    expect(keyAppliesTo(ofList, 'VALUE')).toBe(false);
  });

  test('a key of what holds other values applies to a group and to a list, not to one value', () => {
    const collapsible = keyNamed('form:collapsible');

    expect(keyAppliesTo(collapsible, 'GROUP')).toBe(true);
    expect(keyAppliesTo(collapsible, 'LIST')).toBe(true);
    expect(keyAppliesTo(collapsible, 'VALUE')).toBe(false);
  });

  test('a key without shapes applies to every shape, and every key applies while the shape is unknown', () => {
    const everywhere = ATTRIBUTE_PROTOCOL.find((key) => !key.appliesTo);

    if (everywhere) {
      expect(keyAppliesTo(everywhere, 'VALUE')).toBe(true);
      expect(keyAppliesTo(everywhere, 'GROUP')).toBe(true);
    }
    expect(keyAppliesTo(keyNamed('list:composite.layout'), undefined)).toBe(true);
  });

  test('every key says its shapes in the backend’s model', () => {
    const shapes = new Set(ATTRIBUTE_PROTOCOL.flatMap((key) => key.appliesTo ?? []));

    expect([...shapes].sort()).toEqual(['GROUP', 'LIST', 'VALUE']);
  });
});

describe('inactiveReason', () => {
  test('says why a stored key is ignored', () => {
    expect(inactiveReason('list:badge.color', {}, 'VALUE')).toMatch(/list:display/);
    expect(inactiveReason('list:composite.layout', {}, 'VALUE')).toMatch(/type/);
    expect(inactiveReason('foo:bar', {}, 'VALUE')).toMatch(/Custom/);
  });

  test('is null for a key that is read', () => {
    expect(inactiveReason('form:size', {}, 'VALUE')).toBeNull();
    expect(inactiveReason('list:composite.layout', {}, 'GROUP')).toBeNull();
    expect(inactiveReason('', {}, 'VALUE')).toBeNull();
  });
});

describe('the screens still on the old model', () => {
  test.each([
    ['SIMPLE_PROPERTY', 'VALUE'],
    ['COMPLEX_PROPERTY', 'VALUE'],
    ['COMPOSITE_PROPERTY', 'GROUP'],
    ['LIST_PROPERTY', 'LIST'],
    ['SET_PROPERTY', 'LIST'],
  ] as const)('%s is read as a %s', (legacyType, shape) => {
    expect(shapeOfLegacyType(legacyType)).toBe(shape);
  });

  test('no type is no shape', () => {
    expect(shapeOfLegacyType(undefined)).toBeUndefined();
  });
});
