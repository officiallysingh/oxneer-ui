/** The options of a property: the backend's rule first, the designer's own otherwise. */
import type { DefinitionRevision, PropertyDefinition } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import { choiceModeOf, choicesOf, isSeveralAtOnce } from '../choices';

const form = (recordedAnswer('217-definition-form-revision.json').body as DefinitionRevision)
  .properties as PropertyDefinition[];
const catalogue = (
  recordedAnswer('212-definition-catalogue-revision.json').body as DefinitionRevision
).properties as PropertyDefinition[];

const named = (properties: PropertyDefinition[], name: string) =>
  properties.find((property) => property.name === name) as PropertyDefinition;

describe('the options of a property', () => {
  test('those of its ONE_OF rule, which the backend holds the value to', () => {
    expect(choicesOf(named(form, 'category'), {})).toEqual({
      isRule: true,
      options: [
        { value: 'RETAIL', label: 'Retail' },
        { value: 'WHOLESALE', label: 'Wholesale' },
        { value: 'EXPORT', label: 'Export' },
      ],
    });
  });

  test('a number has them too', () => {
    const choices = choicesOf(named(catalogue, 'storage'), {});

    expect(choices?.isRule).toBe(true);
    expect(choices?.options.map((option) => option.value)).toEqual(['64', '128', '256']);
  });

  test('the rule counts where the designer wrote options as well', () => {
    const choices = choicesOf(named(form, 'category'), { 'style:options': 'A:a,B:b' });

    expect(choices?.isRule).toBe(true);
    expect(choices?.options).toHaveLength(3);
  });

  test("the designer's own, where no rule gives any", () => {
    expect(choicesOf(named(form, 'occupation'), { 'style:options': 'Trader:T,Dealer:D' })).toEqual({
      isRule: false,
      options: [
        { label: 'Trader', value: 'T' },
        { label: 'Dealer', value: 'D' },
      ],
    });
  });

  test('none without a rule and without the attribute', () => {
    expect(choicesOf(named(form, 'occupation'), {})).toBeNull();
  });

  test('never for a date, a yes/no value or a file, whatever the attribute says', () => {
    const attrs = { 'style:options': 'A:a,B:b' };

    expect(choicesOf(named(form, 'since'), attrs)).toBeNull();
    expect(choicesOf(named(form, 'registered'), attrs)).toBeNull();
    expect(choicesOf(named(form, 'licence'), attrs)).toBeNull();
  });
});

describe('how the options are shown', () => {
  const ofRule = { isRule: true, options: [] };
  const ofDesigner = { isRule: false, options: [] };

  test('a dropdown unless the designer asks for another look', () => {
    expect(choiceModeOf(undefined, ofRule)).toBe('select');
    expect(choiceModeOf('textarea', ofRule)).toBe('select');
    expect(choiceModeOf('radio', ofRule)).toBe('radio');
    expect(choiceModeOf('segmented', ofRule)).toBe('segmented');
    expect(choiceModeOf('option-pills', ofRule)).toBe('option-pills');
  });

  test('a rule allows one value: a look that takes several falls back to the dropdown', () => {
    expect(choiceModeOf('multi-pills', ofRule)).toBe('select');
    expect(choiceModeOf('checkbox-group', ofRule)).toBe('select');
  });

  test("the designer's own options can be chosen several at once", () => {
    expect(choiceModeOf('multi-pills', ofDesigner)).toBe('multi-pills');
    expect(choiceModeOf('checkbox-group', ofDesigner)).toBe('checkbox-group');
  });

  test('which looks take several', () => {
    expect(isSeveralAtOnce('multi-pills')).toBe(true);
    expect(isSeveralAtOnce('checkbox-group')).toBe(true);
    expect(isSeveralAtOnce('select')).toBe(false);
    expect(isSeveralAtOnce('option-pills')).toBe(false);
  });
});
