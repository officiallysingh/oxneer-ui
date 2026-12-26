/** The forms of a state, a city and an area: their values, their rules, and how they become a request. */
import {
  PIN_CODE,
  type AreaChange,
  type AreaCreation,
  type CityChange,
  type CityCreation,
  type StateChange,
  type StateCreation,
} from '@oxneer/api';
import { z } from 'zod';

import {
  AREA_NAME_PATTERN,
  CITY_NAME_PATTERN,
  STATE_CODE_PATTERN,
  STATE_NAME_PATTERN,
} from '@/lib/validation';

import type { AreaRow, CityRow, StateRow } from './location-rows';

/** What a form is open for: a new record, or a saved one to change. */
export type StateTarget = { kind: 'new' } | { kind: 'saved'; saved: StateRow };
/** `state` is the state the city is added to, when it is added from a state's row. */
export type CityTarget =
  { kind: 'new'; state: StateRow | null } | { kind: 'saved'; saved: CityRow };
/** `city` is the city the area is added to, when it is added from a city's row. */
export type AreaTarget = { kind: 'new'; city: CityRow | null } | { kind: 'saved'; saved: AreaRow };

// The backend's limit of every name (`StateCreationRQ`, `CityCreationRQ`, `AreaCreationRQ`); what a name
// may hold is in `lib/validation`.
const NAME_MAX = 100;
const sameText = (one: string, other: string) =>
  one.trim().toLowerCase() === other.trim().toLowerCase();

const nameOf = (allowed: RegExp, allowedInWords: string) =>
  z
    .string()
    .trim()
    .min(1, 'Enter a name')
    .max(NAME_MAX, `${NAME_MAX} characters at most`)
    .regex(allowed, allowedInWords);

// --- A state ---

/** The fields are named as the backend names them. */
export interface StateFormValues {
  code: string;
  name: string;
  isUT: boolean;
}

export function stateValuesOf(target: StateTarget): StateFormValues {
  if (target.kind === 'new') return { code: '', name: '', isUT: false };
  const { code, name, isUnionTerritory } = target.saved;
  return { code, name, isUT: isUnionTerritory };
}

/**
 * The backend answers a code that is taken with a conflict that names no field (BF-00-45), and
 * takes a name another state has (BF-50-06). Every state is read, so both are said here.
 */
export function stateRules(target: StateTarget, states: readonly StateRow[]) {
  const ownId = target.kind === 'saved' ? target.saved.id : null;
  const others = states.filter((state) => state.id !== ownId);

  return z
    .object({
      code: z
        .string()
        .transform((typed) => typed.trim().toUpperCase())
        .pipe(z.string().min(1, 'Enter a code').regex(STATE_CODE_PATTERN, 'Two letters, as in MH')),
      name: nameOf(STATE_NAME_PATTERN, 'Letters and spaces only'),
      isUT: z.boolean(),
    })
    .superRefine((values, context) => {
      const withCode = others.find((state) => state.code === values.code);
      if (withCode) {
        context.addIssue({
          code: 'custom',
          path: ['code'],
          message: `${withCode.name} has this code`,
        });
      }
      if (others.some((state) => sameText(state.name, values.name))) {
        context.addIssue({
          code: 'custom',
          path: ['name'],
          message: 'Another state has this name',
        });
      }
    });
}

export function stateCreationOf(values: StateFormValues): StateCreation {
  return { code: values.code, name: values.name, isUT: values.isUT };
}

/** What differs from the saved state. Empty when nothing does: the backend refuses a change of nothing. */
export function stateChangeOf(values: StateFormValues, saved: StateRow): StateChange {
  return {
    ...(values.code !== saved.code && { code: values.code }),
    ...(values.name !== saved.name && { name: values.name }),
    ...(values.isUT !== saved.isUnionTerritory && { isUT: values.isUT }),
  };
}

// --- A city ---

export interface CityFormValues {
  name: string;
  /** The state the city lies in. Another one on a saved city moves it, with its areas. */
  stateId: string;
}

export function cityValuesOf(target: CityTarget): CityFormValues {
  if (target.kind === 'new') return { name: '', stateId: target.state?.id ?? '' };
  return { name: target.saved.name, stateId: target.saved.state?.id ?? '' };
}

export function cityRules() {
  return z.object({
    name: nameOf(CITY_NAME_PATTERN, 'Letters, digits, spaces and . , & ( ) - only'),
    stateId: z.string().min(1, 'Pick a state'),
  });
}

/**
 * Whether another city of the list has the name, whatever the case. The backend takes two cities
 * of one name in a state (BF-50-06); the form asks the state's cities before it sends.
 */
export function nameTakenIn(
  cities: readonly CityRow[],
  name: string,
  ownId: string | null,
): boolean {
  return cities.some((city) => city.id !== ownId && sameText(city.name, name));
}

export function cityCreationOf(values: CityFormValues): CityCreation {
  return { name: values.name };
}

export function cityChangeOf(values: CityFormValues, saved: CityRow): CityChange {
  return {
    ...(values.name !== saved.name && { name: values.name }),
    ...(values.stateId !== saved.state?.id && { stateId: values.stateId }),
  };
}

// --- An area ---

/** As the map field holds them: one of the two may be missing while the person types. */
export interface CoordinatesTyped {
  latitude?: number;
  longitude?: number;
}

export interface AreaFormValues {
  name: string;
  pinCode: string;
  /** Not sent: the state narrows the cities to pick from. */
  stateId: string;
  /** The city the area lies in. Another one on a saved area moves it. */
  cityId: string;
  coordinates: CoordinatesTyped;
}

const coordinatesOf = (area: AreaRow): CoordinatesTyped =>
  area.latitude === null || area.longitude === null
    ? {}
    : { latitude: area.latitude, longitude: area.longitude };

export function areaValuesOf(target: AreaTarget): AreaFormValues {
  const city = target.kind === 'new' ? target.city : target.saved.city;
  const placed = { stateId: city?.state?.id ?? '', cityId: city?.id ?? '' };
  if (target.kind === 'new') return { name: '', pinCode: '', ...placed, coordinates: {} };
  const { name, pinCode } = target.saved;
  return { name, pinCode, ...placed, coordinates: coordinatesOf(target.saved) };
}

const isNumber = (value: number | undefined): value is number =>
  value !== undefined && !Number.isNaN(value);

/** Why the coordinates cannot be saved, or `null`. */
function coordinatesRefusal(typed: CoordinatesTyped, hadCoordinates: boolean): string | null {
  const hasLatitude = isNumber(typed.latitude);
  const hasLongitude = isNumber(typed.longitude);
  if (hasLatitude !== hasLongitude) return 'Give both the latitude and the longitude, or neither';
  // The backend ignores a coordinate sent as nothing, so one that is saved stays (BF-50-07).
  if (!hasLatitude) return hadCoordinates ? 'Coordinates can be replaced, not removed' : null;
  const onTheGlobe = Math.abs(typed.latitude ?? 0) <= 90 && Math.abs(typed.longitude ?? 0) <= 180;
  // The backend takes any number (BF-50-07).
  return onTheGlobe ? null : 'A latitude is between -90 and 90, a longitude between -180 and 180';
}

export function areaRules(target: AreaTarget) {
  const hadCoordinates = target.kind === 'saved' && target.saved.latitude !== null;

  return z
    .object({
      name: nameOf(AREA_NAME_PATTERN, "Letters, digits, spaces and . , & ( ) ' / - only"),
      pinCode: z
        .string()
        // The backend takes a space after the third digit and drops it; so does the form.
        .transform((typed) => typed.replace(/\s/g, ''))
        .pipe(z.string().min(1, 'Enter a PIN code').regex(PIN_CODE, 'Six digits, the first not 0')),
      stateId: z.string(),
      cityId: z.string().min(1, 'Pick a city'),
      coordinates: z.object({
        latitude: z.number().optional(),
        longitude: z.number().optional(),
      }),
    })
    .superRefine((values, context) => {
      const refusal = coordinatesRefusal(values.coordinates, hadCoordinates);
      if (refusal) context.addIssue({ code: 'custom', path: ['coordinates'], message: refusal });
    });
}

const coordinatesToSend = (typed: CoordinatesTyped) =>
  isNumber(typed.latitude) && isNumber(typed.longitude)
    ? { latitude: typed.latitude, longitude: typed.longitude }
    : {};

export function areaCreationOf(values: AreaFormValues): AreaCreation {
  return { name: values.name, pinCode: values.pinCode, ...coordinatesToSend(values.coordinates) };
}

/**
 * What differs from the saved area, with the PIN code, which the backend's document asks for in
 * every change. `null` when nothing differs: then nothing is sent.
 */
export function areaChangeOf(values: AreaFormValues, saved: AreaRow): AreaChange | null {
  const typed = coordinatesToSend(values.coordinates);
  const movesOnTheMap =
    typed.latitude !== undefined &&
    (typed.latitude !== saved.latitude || typed.longitude !== saved.longitude);
  const differs = {
    ...(values.name !== saved.name && { name: values.name }),
    ...(movesOnTheMap && typed),
    ...(values.cityId !== saved.city?.id && { cityId: values.cityId }),
  };
  const nothingDiffers = Object.keys(differs).length === 0 && values.pinCode === saved.pinCode;
  return nothingDiffers ? null : { pinCode: values.pinCode, ...differs };
}
