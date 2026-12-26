/**
 * States, their cities and the cities' areas: what an address is picked from. Reading needs
 * `master.data.locations.read`; creating, changing and deleting each need their own permission.
 *
 * Nothing here has a version: the last change wins. A state is deleted with its cities and their
 * areas, a city with its areas.
 */
import type { Api } from '../client';
import type { operations } from '../generated/schema';
import type { Area, City } from '../places';
import type { Schemas } from '../types';
import { dataOf, written, type Written } from '../versioned';
import type { Page } from '../wire';

/** A state or union territory: `{id, code, name, isUT}`. Its cities are a read of their own. */
export type State = Schemas['StateVM'];
/** `code` is two capital letters no other state has; `name` takes letters and spaces only. */
export type StateCreation = Schemas['StateCreationRQ'];
export type StateChange = Schemas['StateUpdationRQ'];
/** A name of letters, digits, spaces and `. , & ( ) -`. Two cities of a state may share a name. */
export type CityCreation = Schemas['CityCreationRQ'];
/** `stateId` moves the city, with its areas, to another state. */
export type CityChange = Schemas['CityUpdationRQ'];
/** A PIN code is six digits, the first not zero; a space after the third is taken and dropped. */
export type AreaCreation = Schemas['AreaCreationRQ'];
/** `cityId` moves the area to another city. */
export type AreaChange = Schemas['AreaUpdationRQ'];

/** One page of a search: `phrases` are looked for in the names, `sort` is `name,asc`. */
export type CityQuery = NonNullable<operations['get-cities-page']['parameters']['query']>;
export type AreaQuery = NonNullable<operations['get-areas-page']['parameters']['query']>;

/** Every state, by name. The list is not paged. */
export async function listStates(api: Api): Promise<State[]> {
  return dataOf(await api.GET('/api/v1/master/states'));
}

/** A code another state has is a 409 `conflict` that names no field. */
export async function createState(api: Api, state: StateCreation): Promise<Written> {
  return written(await api.POST('/api/v1/master/states', { body: state }));
}

export async function updateState(api: Api, id: string, change: StateChange): Promise<void> {
  await api.PATCH('/api/v1/master/states/{id}', { params: { path: { id } }, body: change });
}

/** Deletes the state with its cities and all their areas. */
export async function deleteState(api: Api, id: string): Promise<void> {
  await api.DELETE('/api/v1/master/states/{id}', { params: { path: { id } } });
}

/** The cities of one state, by name, without their state. */
export async function listCitiesOfState(api: Api, stateId: string): Promise<City[]> {
  const answer = await api.GET('/api/v1/master/states/{id}/cities', {
    params: { path: { id: stateId } },
  });
  return dataOf(answer);
}

/** One page of all cities, each with its state. */
export async function listCities(api: Api, query: CityQuery = {}): Promise<Page<City>> {
  const answer = await api.GET('/api/v1/master/cities', {
    params: { query, header: { 'x-expand': ['state'] } },
  });
  return dataOf(answer);
}

export async function createCity(api: Api, stateId: string, city: CityCreation): Promise<Written> {
  const answer = await api.POST('/api/v1/master/states/{id}/cities', {
    params: { path: { id: stateId } },
    body: city,
  });
  return written(answer);
}

export async function updateCity(api: Api, id: string, change: CityChange): Promise<void> {
  await api.PATCH('/api/v1/master/cities/{id}', { params: { path: { id } }, body: change });
}

/** Deletes the city with its areas. */
export async function deleteCity(api: Api, id: string): Promise<void> {
  await api.DELETE('/api/v1/master/cities/{id}', { params: { path: { id } } });
}

/** The areas of one city, without their city. A large city has some hundreds. */
export async function listAreasOfCity(api: Api, cityId: string): Promise<Area[]> {
  const answer = await api.GET('/api/v1/master/cities/{id}/areas', {
    params: { path: { id: cityId } },
  });
  return dataOf(answer);
}

/**
 * One page of all areas, each with its city and the city's state. There are more than a hundred
 * thousand; the list has no filter by city (the areas of one city are `listAreasOfCity`).
 */
export async function listAreas(api: Api, query: AreaQuery = {}): Promise<Page<Area>> {
  const answer = await api.GET('/api/v1/master/areas', {
    params: { query, header: { 'x-expand': ['*'] } },
  });
  return dataOf(answer);
}

export async function createArea(api: Api, cityId: string, area: AreaCreation): Promise<Written> {
  const answer = await api.POST('/api/v1/master/cities/{id}/areas', {
    params: { path: { id: cityId } },
    body: area,
  });
  return written(answer);
}

export async function updateArea(api: Api, id: string, change: AreaChange): Promise<void> {
  await api.PATCH('/api/v1/master/areas/{id}', { params: { path: { id } }, body: change });
}

export async function deleteArea(api: Api, id: string): Promise<void> {
  await api.DELETE('/api/v1/master/areas/{id}', { params: { path: { id } } });
}
