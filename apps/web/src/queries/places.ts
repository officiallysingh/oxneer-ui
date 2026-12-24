/** The city, state and areas of a PIN code, for filling an address. */
import { getCityOfPinCode, listAreasOfPinCode } from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';

export const placeQueries = {
  /** The city a PIN code lies in, with its state. A 404 `city-not-found` for an unknown one. */
  cityOfPinCode: (pinCode: string) =>
    queryOptions({
      queryKey: ['places', 'city-of-pin-code', pinCode] as const,
      queryFn: () => getCityOfPinCode(api, pinCode),
    }),
  /** The areas that share a PIN code. None for an unknown one. */
  areasOfPinCode: (pinCode: string) =>
    queryOptions({
      queryKey: ['places', 'areas-of-pin-code', pinCode] as const,
      queryFn: () => listAreasOfPinCode(api, pinCode),
    }),
};
