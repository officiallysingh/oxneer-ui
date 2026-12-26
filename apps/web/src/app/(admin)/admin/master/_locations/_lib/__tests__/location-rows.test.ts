import {
  areaRowOf,
  cityRowOf,
  countOf,
  placeOf,
  searchedAreas,
  searchedStates,
  stateRowOf,
} from '../location-rows';

const maharashtra = stateRowOf({ id: 's1', code: 'MH', name: 'Maharashtra', isUT: false });
const delhi = stateRowOf({ id: 's2', code: 'DL', name: 'Delhi', isUT: true });

describe('rows', () => {
  test('a state is a union territory only when the backend says so', () => {
    expect(delhi.isUnionTerritory).toBe(true);
    expect(stateRowOf({ id: 's3', code: 'GA', name: 'Goa', isUT: null }).isUnionTerritory).toBe(
      false,
    );
  });

  test('a city read under its state knows it; one read with its state takes that', () => {
    expect(cityRowOf({ id: 'c1', name: 'Pune' }, maharashtra).state).toBe(maharashtra);
    expect(cityRowOf({ id: 'c1', name: 'Pune', state: { id: 's2', code: 'DL' } }).state?.code).toBe(
      'DL',
    );
    expect(cityRowOf({ id: 'c1', name: 'Pune' }).state).toBeNull();
  });

  test('an area has coordinates only when both are set', () => {
    const pune = cityRowOf({ id: 'c1', name: 'Pune' }, maharashtra);

    expect(areaRowOf({ id: 'a1', name: 'Aundh', pinCode: '411007' }, pune)).toEqual({
      id: 'a1',
      name: 'Aundh',
      pinCode: '411007',
      latitude: null,
      longitude: null,
      city: pune,
    });
    expect(
      areaRowOf({ id: 'a1', name: 'Aundh', pinCode: '411007', latitude: 18.5, longitude: 73.8 }),
    ).toMatchObject({ latitude: 18.5, longitude: 73.8, city: null });
  });
});

describe('what a row says', () => {
  test('where a city lies', () => {
    expect(placeOf(cityRowOf({ id: 'c1', name: 'Pune' }, maharashtra))).toBe('Pune, Maharashtra');
    expect(placeOf(cityRowOf({ id: 'c1', name: 'Pune' }))).toBe('Pune');
    expect(placeOf(null)).toBe('');
  });

  test('a count names one thing in the singular', () => {
    expect(countOf(1, 'city', 'cities')).toBe('1 city');
    expect(countOf(36, 'city', 'cities')).toBe('36 cities');
  });
});

describe('searching what is read whole', () => {
  test('states are found by a part of the name or by the code, whatever the case', () => {
    expect(searchedStates([maharashtra, delhi], 'rash')).toEqual([maharashtra]);
    expect(searchedStates([maharashtra, delhi], 'dl')).toEqual([delhi]);
    expect(searchedStates([maharashtra, delhi], '  ')).toEqual([maharashtra, delhi]);
    expect(searchedStates([maharashtra, delhi], 'goa')).toEqual([]);
  });

  test('the areas of a city are found by a part of the name or of the PIN code', () => {
    const aundh = areaRowOf({ id: 'a1', name: 'Aundh', pinCode: '411007' });
    const baner = areaRowOf({ id: 'a2', name: 'Baner', pinCode: '411045' });

    expect(searchedAreas([aundh, baner], 'ban')).toEqual([baner]);
    expect(searchedAreas([aundh, baner], '4110')).toEqual([aundh, baner]);
    expect(searchedAreas([aundh, baner], '411007')).toEqual([aundh]);
  });
});
