/** Places a person fills an address from: the city and state of a PIN code, and its areas. */
import type { Api } from './client';
import type { Schemas } from './types';
import { dataOf } from './versioned';

/** A city, with its state when the read asks for it. */
export type City = Schemas['CityVM'];
/** A named part of a city that shares a PIN code with others. */
export type Area = Schemas['AreaVM'];

/** A PIN code of India: six digits, the first not zero. */
export const PIN_CODE = /^[1-9][0-9]{5}$/;

/**
 * The city a PIN code lies in, with its state. An unknown PIN code is a 404 `city-not-found`.
 * Only the state can be asked for with the city: its areas are a read of their own.
 */
export async function getCityOfPinCode(api: Api, pinCode: string): Promise<City> {
  const answer = await api.GET('/api/v1/master/cities/pin-code/{pinCode}', {
    params: { path: { pinCode }, header: { 'x-expand': ['state'] } },
  });
  return dataOf(answer);
}

/** The areas that share a PIN code, to pick one from. None for a PIN code the backend does not know. */
export async function listAreasOfPinCode(api: Api, pinCode: string): Promise<Area[]> {
  const answer = await api.GET('/api/v1/master/areas/pin-code/{pinCode}', {
    params: { path: { pinCode } },
  });
  return dataOf(answer);
}
