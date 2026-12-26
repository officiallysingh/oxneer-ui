/** The calls of states, cities and areas, against the answers recorded from the backend. */
import {
  createArea,
  createCity,
  createState,
  deleteState,
  listAreas,
  listAreasOfCity,
  listCities,
  listCitiesOfState,
  listStates,
  updateArea,
  updateCity,
  updateState,
} from '../locations';
import { masterClientAnswering } from './recorded';

const STATE = '6b2f6ca1847646b18de4cc3e';
const OTHER_STATE = '6b2f6ca1847646b18de4cc49';
const CITY = '6b2f6ca2847646b18de4cc5d';
const AREA = '6b2f6ca2847646b18de4cc63';

describe('states', () => {
  test('a state is its id, code and name, and whether it is a union territory; no cities', async () => {
    const { api, backend } = masterClientAnswering('states-200.json');

    const states = await listStates(api);

    expect(backend.onlyCall.path).toBe('/api/v1/master/states');
    expect(backend.onlyCall.headers.get('x-expand')).toBeNull();
    expect(states[0]).toEqual({
      id: '6b2f542469c30fea363629d3',
      code: 'DL',
      name: 'Delhi',
      isUT: true,
    });
  });

  test('a code another state has is a conflict that names no field', async () => {
    const { api } = masterClientAnswering('state-create-409-conflict.json');

    await expect(createState(api, { code: 'ZZ', name: 'Lane Fifty Other' })).rejects.toMatchObject({
      status: 409,
      code: 'conflict',
      violations: [],
    });
  });

  test('a code that is not two capitals and a name with a digit are refused at their fields', async () => {
    const { api } = masterClientAnswering('state-create-400.json');

    const refusal = createState(api, { code: 'z1', name: 'Probe 2' });

    await expect(refusal).rejects.toHaveProperty(
      'violations',
      expect.arrayContaining([
        expect.objectContaining({ field: 'code' }),
        { field: 'name', message: 'must match "^[a-zA-Z ]+$"' },
      ]),
    );
  });

  test('a change sends only what changes', async () => {
    const { api, backend } = masterClientAnswering('state-patch-200.json');

    await updateState(api, STATE, { name: 'Lane Fifty Recorded', isUT: true });

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.path).toBe(`/api/v1/master/states/${STATE}`);
    expect(JSON.parse(backend.onlyCall.body)).toEqual({ name: 'Lane Fifty Recorded', isUT: true });
  });

  test('a delete of a state that is gone says so', async () => {
    const { api } = masterClientAnswering('state-delete-200.json', 'state-delete-404.json');

    await deleteState(api, STATE);
    await expect(deleteState(api, STATE)).rejects.toMatchObject({
      status: 404,
      code: 'state-not-found',
    });
  });
});

describe('cities', () => {
  test('the cities of a state are read by their own call', async () => {
    const { api, backend } = masterClientAnswering('cities-of-state-200.json');

    const cities = await listCitiesOfState(api, STATE);

    expect(backend.onlyCall.path).toBe(`/api/v1/master/states/${STATE}/cities`);
    expect(cities.map((city) => city.name)).toEqual(['Lane Fifty City', 'lane fifty city']);
  });

  test('the list of all cities is searched with phrases, paged, and asks for the state', async () => {
    const { api, backend } = masterClientAnswering('cities-page-200.json');

    const page = await listCities(api, {
      phrases: ['Lane Fifty'],
      page: 0,
      size: 1,
      sort: ['name,asc'],
    });

    expect(backend.onlyCall.path).toBe('/api/v1/master/cities');
    const sent = new URLSearchParams(backend.onlyCall.search);
    expect(sent.getAll('phrases')).toEqual(['Lane Fifty']);
    expect(sent.get('searchText')).toBeNull();
    expect(backend.onlyCall.headers.get('x-expand')).toBe('state');
    expect(page.content[0]?.state?.code).toBe('ZZ');
    expect(page.page.totalRecords).toBe(2);
  });

  test('a city is created under its state, and moved by a change', async () => {
    const { api, backend } = masterClientAnswering('city-create-201.json', 'city-patch-200.json');

    const created = await createCity(api, STATE, { name: 'Lane Fifty Town' });
    await updateCity(api, CITY, { name: 'Lane Fifty Moved', stateId: OTHER_STATE });

    expect(created.id).toBe('6b2f6cb6847646b18de4cce6');
    expect(backend.paths.filter((call) => !call.includes('csrf'))).toEqual([
      `POST /api/v1/master/states/${STATE}/cities`,
      `PATCH /api/v1/master/cities/${CITY}`,
    ]);
  });
});

describe('areas', () => {
  test('the areas of a city are read by their own call; coordinates are there when set', async () => {
    const { api, backend } = masterClientAnswering('areas-of-city-200.json');

    const areas = await listAreasOfCity(api, CITY);

    expect(backend.onlyCall.path).toBe(`/api/v1/master/cities/${CITY}/areas`);
    expect(areas.map((area) => [area.name, area.pinCode, area.latitude])).toEqual([
      ['Lane Fifty Area', '999001', undefined],
      ['Lane Fifty Area Two', '999001', 18.5],
    ]);
  });

  test('the list of all areas is searched with phrases and asks for the city with its state', async () => {
    const { api, backend } = masterClientAnswering('areas-page-200.json');

    const page = await listAreas(api, { phrases: ['Lane Fifty'], page: 0, size: 1 });

    expect(backend.onlyCall.path).toBe('/api/v1/master/areas');
    const sent = new URLSearchParams(backend.onlyCall.search);
    expect(sent.getAll('phrases')).toEqual(['Lane Fifty']);
    expect(sent.get('cityId')).toBeNull();
    expect(backend.onlyCall.headers.get('x-expand')).toBe('*');
    // The city had been moved to the other state when this was recorded.
    expect(page.content[0]?.city?.state?.id).toBe(OTHER_STATE);
  });

  test('an area is created under its city, and changed with its PIN code', async () => {
    const { api, backend } = masterClientAnswering('area-create-201.json', 'area-patch-200.json');

    const created = await createArea(api, CITY, { name: 'Lane Fifty Quarter', pinCode: '999002' });
    await updateArea(api, AREA, {
      name: 'Lane Fifty Area Three',
      pinCode: '999003',
      latitude: 18.52,
      longitude: 73.85,
    });

    expect(created.id).toBe('6b2f6cb7847646b18de4ccfe');
    expect(backend.paths.filter((call) => !call.includes('csrf'))).toEqual([
      `POST /api/v1/master/cities/${CITY}/areas`,
      `PATCH /api/v1/master/areas/${AREA}`,
    ]);
  });
});
