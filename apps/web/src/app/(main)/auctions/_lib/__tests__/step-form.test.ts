import type { PropertyDefinition, Step } from '@oxneer/api';

import {
  auctionWithForm,
  FORM_DEFINITION,
  FORM_REVISION,
  FORM_TYPE,
} from '../../_testing/form-fixture';
import { answersToSend, askedOf, formOf } from '../step-form';

const PROPERTIES = FORM_DEFINITION.properties as PropertyDefinition[];
const [terms, profile] = auctionWithForm().workflow as [Step, Step];

describe('the form a step asks for', () => {
  test('a form step names its form and the revision', () => {
    expect(formOf(profile)).toEqual({ typeId: FORM_TYPE, revision: FORM_REVISION });
  });

  test('a step of another kind has none', () => {
    expect(formOf(terms)).toBeNull();
  });

  test('a form step that names no form, or no revision, has none to read', () => {
    expect(formOf({ ...profile, typeId: null } as unknown as Step)).toBeNull();
    expect(formOf({ ...profile, revision: null } as unknown as Step)).toBeNull();
  });
});

describe('what a form asks at its top', () => {
  test('each field by its label, with whether it is required, in the form’s order', () => {
    expect(askedOf(PROPERTIES)).toEqual([
      { name: 'occupation', label: 'Occupation', required: true },
      { name: 'sector', label: 'Sector', required: false },
      { name: 'company', label: 'Company', required: false },
      { name: 'brands', label: 'Brands', required: false },
      { name: 'licence', label: 'Trade licence', required: false },
    ]);
  });

  test('a form without fields asks nothing', () => {
    expect(askedOf([])).toEqual([]);
  });
});

describe('the answers that are sent', () => {
  test('what was answered, nested as the form defines it; what was left empty is left out', () => {
    const typed = { occupation: 'Trader', sector: '', company: { name: 'Acme', size: '' } };

    expect(answersToSend(PROPERTIES, typed)).toEqual({
      occupation: 'Trader',
      company: { name: 'Acme' },
      brands: [],
    });
  });

  test('nothing answered is nothing to send: an empty list alone is no answer', () => {
    expect(answersToSend(PROPERTIES, {})).toBeNull();
    expect(answersToSend(PROPERTIES, { occupation: '', company: {}, brands: [] })).toBeNull();
  });

  test('a list with an entry is an answer', () => {
    expect(answersToSend(PROPERTIES, { brands: ['Acme'] })).toEqual({ brands: ['Acme'] });
  });

  test('a form without a list and without an answer is nothing to send either', () => {
    const [occupation] = PROPERTIES;

    expect(answersToSend([occupation!], {})).toBeNull();
    expect(answersToSend([occupation!], { occupation: 'Trader' })).toEqual({
      occupation: 'Trader',
    });
  });
});
