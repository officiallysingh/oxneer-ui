import {
  areaChangeOf,
  areaCreationOf,
  areaRules,
  areaValuesOf,
  cityChangeOf,
  cityRules,
  cityValuesOf,
  nameTakenIn,
  stateChangeOf,
  stateCreationOf,
  stateRules,
  stateValuesOf,
  type AreaFormValues,
  type StateFormValues,
} from '../location-forms';
import { areaRowOf, cityRowOf, stateRowOf } from '../location-rows';

const maharashtra = stateRowOf({ id: 's1', code: 'MH', name: 'Maharashtra', isUT: false });
const delhi = stateRowOf({ id: 's2', code: 'DL', name: 'Delhi', isUT: true });
const states = [maharashtra, delhi];
const pune = cityRowOf({ id: 'c1', name: 'Pune' }, maharashtra);
const aundh = areaRowOf(
  { id: 'a1', name: 'Aundh', pinCode: '411007', latitude: 18.56, longitude: 73.81 },
  pune,
);

/** The first message of each refused field: the one the form shows. */
function refusals(rules: { safeParse: (values: unknown) => unknown }, values: unknown) {
  const result = rules.safeParse(values) as {
    success: boolean;
    error?: { issues: { path: PropertyKey[]; message: string }[] };
  };
  const byField: Record<string, string> = {};
  for (const issue of result.error?.issues ?? []) {
    byField[String(issue.path[0])] ??= issue.message;
  }
  return byField;
}

describe('a state', () => {
  const newState = stateRules({ kind: 'new' }, states);
  const typed = (over: Partial<StateFormValues>): StateFormValues => ({
    code: 'GA',
    name: 'Goa',
    isUT: false,
    ...over,
  });

  test('a code is two letters and is sent in capitals', () => {
    expect(newState.parse(typed({ code: ' ga ' })).code).toBe('GA');
    expect(refusals(newState, typed({ code: 'G1' }))).toEqual({
      code: 'Two letters, as in MH',
    });
    expect(refusals(newState, typed({ code: '' }))).toEqual({ code: 'Enter a code' });
  });

  test('a code or a name another state has is refused, whatever the case', () => {
    expect(refusals(newState, typed({ code: 'mh' }))).toEqual({
      code: 'Maharashtra has this code',
    });
    expect(refusals(newState, typed({ name: 'delhi' }))).toEqual({
      name: 'Another state has this name',
    });
  });

  test('a state keeps its own code and name', () => {
    const saved = stateRules({ kind: 'saved', saved: maharashtra }, states);

    expect(refusals(saved, stateValuesOf({ kind: 'saved', saved: maharashtra }))).toEqual({});
  });

  test('a name takes letters and spaces only, a hundred at most', () => {
    expect(refusals(newState, typed({ name: 'Goa 2' }))).toEqual({
      name: 'Letters and spaces only',
    });
    expect(refusals(newState, typed({ name: ' ' }))).toEqual({ name: 'Enter a name' });
    expect(refusals(newState, typed({ name: 'a'.repeat(101) }))).toEqual({
      name: '100 characters at most',
    });
  });

  test('a creation sends all three; a change only what differs', () => {
    expect(stateCreationOf(typed({ isUT: true }))).toEqual({ code: 'GA', name: 'Goa', isUT: true });
    expect(stateChangeOf(typed({ code: 'MH', name: 'Maharashtra' }), maharashtra)).toEqual({});
    expect(stateChangeOf(typed({ code: 'MH', name: 'Maha', isUT: true }), maharashtra)).toEqual({
      name: 'Maha',
      isUT: true,
    });
  });
});

describe('a city', () => {
  const rules = cityRules();

  test('needs a name of letters, digits and a few marks, and a state', () => {
    expect(refusals(rules, { name: 'Navi Mumbai (New)', stateId: 's1' })).toEqual({});
    expect(refusals(rules, { name: 'Chandīgarh', stateId: 's1' })).toEqual({});
    expect(refusals(rules, { name: 'City #1', stateId: '' })).toEqual({
      name: 'Letters, digits, spaces and . , & ( ) - only',
      stateId: 'Pick a state',
    });
    expect(refusals(rules, { name: '', stateId: 's1' })).toEqual({ name: 'Enter a name' });
  });

  test('a new city under a state begins in it; without one the state is to pick', () => {
    expect(cityValuesOf({ kind: 'new', state: maharashtra })).toEqual({ name: '', stateId: 's1' });
    expect(cityValuesOf({ kind: 'new', state: null })).toEqual({ name: '', stateId: '' });
    expect(cityValuesOf({ kind: 'saved', saved: pune })).toEqual({ name: 'Pune', stateId: 's1' });
  });

  test('a change sends the name that differs, and the state it moves to', () => {
    expect(cityChangeOf({ name: 'Pune', stateId: 's1' }, pune)).toEqual({});
    expect(cityChangeOf({ name: 'Poona', stateId: 's2' }, pune)).toEqual({
      name: 'Poona',
      stateId: 's2',
    });
  });

  test('a name another city of the state has is taken, whatever the case; its own is not', () => {
    const cities = [pune, cityRowOf({ id: 'c2', name: 'Nashik' }, maharashtra)];

    expect(nameTakenIn(cities, 'nashik', null)).toBe(true);
    expect(nameTakenIn(cities, ' PUNE ', 'c1')).toBe(false);
    expect(nameTakenIn(cities, 'Satara', null)).toBe(false);
  });
});

describe('an area', () => {
  const newArea = areaRules({ kind: 'new', city: pune });
  const typed = (over: Partial<AreaFormValues>): AreaFormValues => ({
    name: 'Baner',
    pinCode: '411045',
    stateId: 's1',
    cityId: 'c1',
    coordinates: {},
    ...over,
  });

  test('a PIN code is six digits, the first not zero; a space in it is dropped', () => {
    expect(newArea.parse(typed({ pinCode: '411 045' })).pinCode).toBe('411045');
    expect(refusals(newArea, typed({ pinCode: '011045' }))).toEqual({
      pinCode: 'Six digits, the first not 0',
    });
    expect(refusals(newArea, typed({ pinCode: '' }))).toEqual({ pinCode: 'Enter a PIN code' });
  });

  test('needs a name and a city', () => {
    expect(refusals(newArea, typed({ name: 'Sector 5/A (East)' }))).toEqual({});
    expect(refusals(newArea, typed({ name: 'Baner #2', cityId: '' }))).toEqual({
      name: "Letters, digits, spaces and . , & ( ) ' / - only",
      cityId: 'Pick a city',
    });
  });

  test('coordinates are both or none, and on the globe', () => {
    expect(refusals(newArea, typed({ coordinates: { latitude: 18.5 } }))).toEqual({
      coordinates: 'Give both the latitude and the longitude, or neither',
    });
    expect(refusals(newArea, typed({ coordinates: { latitude: 200, longitude: 73.8 } }))).toEqual({
      coordinates: 'A latitude is between -90 and 90, a longitude between -180 and 180',
    });
    expect(refusals(newArea, typed({ coordinates: { latitude: 18.5, longitude: 73.8 } }))).toEqual(
      {},
    );
  });

  test('coordinates that are saved can be replaced, not removed', () => {
    const saved = areaRules({ kind: 'saved', saved: aundh });

    expect(refusals(saved, typed({ coordinates: {} }))).toEqual({
      coordinates: 'Coordinates can be replaced, not removed',
    });
  });

  test('a new area under a city begins in it', () => {
    expect(areaValuesOf({ kind: 'new', city: pune })).toEqual({
      name: '',
      pinCode: '',
      stateId: 's1',
      cityId: 'c1',
      coordinates: {},
    });
    expect(areaValuesOf({ kind: 'saved', saved: aundh }).coordinates).toEqual({
      latitude: 18.56,
      longitude: 73.81,
    });
  });

  test('a creation sends coordinates only when there are some', () => {
    expect(areaCreationOf(typed({}))).toEqual({ name: 'Baner', pinCode: '411045' });
    expect(areaCreationOf(typed({ coordinates: { latitude: 18.5, longitude: 73.8 } }))).toEqual({
      name: 'Baner',
      pinCode: '411045',
      latitude: 18.5,
      longitude: 73.8,
    });
  });

  test('a change sends what differs; nothing when nothing does', () => {
    const same = areaValuesOf({ kind: 'saved', saved: aundh });

    expect(areaChangeOf(same, aundh)).toBeNull();
    expect(areaChangeOf({ ...same, name: 'Aundh Gaon', cityId: 'c2' }, aundh)).toEqual({
      pinCode: '411007',
      name: 'Aundh Gaon',
      cityId: 'c2',
    });
    expect(
      areaChangeOf(
        { ...same, pinCode: '411008', coordinates: { latitude: 1, longitude: 2 } },
        aundh,
      ),
    ).toEqual({ pinCode: '411008', latitude: 1, longitude: 2 });
  });
});
