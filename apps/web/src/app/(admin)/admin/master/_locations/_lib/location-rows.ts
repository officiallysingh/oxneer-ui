/** States, cities and areas as the screens show them: every property there, a place knowing what it lies in. */
import type { Area, City, State } from '@oxneer/api';

export interface StateRow {
  id: string;
  /** Two capital letters no other state has. */
  code: string;
  name: string;
  isUnionTerritory: boolean;
}

export interface CityRow {
  id: string;
  name: string;
  /** Its state, when the city was read with it or under it. */
  state: StateRow | null;
}

export interface AreaRow {
  id: string;
  name: string;
  pinCode: string;
  /** Both coordinates, or neither. */
  latitude: number | null;
  longitude: number | null;
  /** Its city, when the area was read with it or under it. */
  city: CityRow | null;
}

export function stateRowOf(state: State): StateRow {
  return {
    id: state.id ?? '',
    code: state.code ?? '',
    name: state.name ?? '',
    isUnionTerritory: state.isUT === true,
  };
}

/** `under` is the state the city was read under: the backend then answers the city without it. */
export function cityRowOf(city: City, under: StateRow | null = null): CityRow {
  return {
    id: city.id ?? '',
    name: city.name ?? '',
    state: city.state ? stateRowOf(city.state) : under,
  };
}

/** `under` is the city the area was read under. */
export function areaRowOf(area: Area, under: CityRow | null = null): AreaRow {
  const hasCoordinates = area.latitude !== undefined && area.longitude !== undefined;
  return {
    id: area.id ?? '',
    name: area.name ?? '',
    pinCode: area.pinCode ?? '',
    latitude: hasCoordinates ? (area.latitude ?? null) : null,
    longitude: hasCoordinates ? (area.longitude ?? null) : null,
    city: area.city ? cityRowOf(area.city) : under,
  };
}

/** Where a city lies: "Pune, Maharashtra". */
export function placeOf(city: CityRow | null): string {
  if (!city) return '';
  return city.state ? `${city.name}, ${city.state.name}` : city.name;
}

/** "1 city", "36 cities". */
export function countOf(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

const holds = (text: string, typed: string) => text.toLowerCase().includes(typed);

/** The states whose name or code holds what was typed. The states are read whole, so the search is the screen's. */
export function searchedStates(states: readonly StateRow[], query: string): StateRow[] {
  const typed = query.trim().toLowerCase();
  if (!typed) return [...states];
  return states.filter((state) => holds(state.name, typed) || holds(state.code, typed));
}

/** The areas of one city whose name or PIN code holds what was typed. */
export function searchedAreas(areas: readonly AreaRow[], query: string): AreaRow[] {
  const typed = query.trim().toLowerCase();
  if (!typed) return [...areas];
  return areas.filter((area) => holds(area.name, typed) || area.pinCode.includes(typed));
}
