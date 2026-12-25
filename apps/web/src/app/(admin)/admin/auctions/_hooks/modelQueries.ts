/**
 * The backend's model lists: the choices the setup offers, each with the platform's label. They
 * change only with a new version of the backend, so each is read once and kept for the session.
 */
import {
  listChoices,
  listCurrencies,
  listEntryCloseTypes,
  listPaymentModes,
  listRoundingModes,
  listTimeZones,
  type ChoiceList,
} from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';

/** Read once: never stale, and kept while the app is open even when no screen shows it. */
const FOR_THE_SESSION = { staleTime: Infinity, gcTime: Infinity } as const;

export const modelQueries = {
  /** One list of choices, each a name with the platform's label: `choices('directions')`. */
  choices: (list: ChoiceList) =>
    queryOptions({
      queryKey: ['auction-model', 'choices', list] as const,
      queryFn: () => listChoices(api, list),
      ...FOR_THE_SESSION,
    }),
  /** The three answers to "until when can people enter?". */
  entryCloseTypes: () =>
    queryOptions({
      queryKey: ['auction-model', 'entry-close-types'] as const,
      queryFn: () => listEntryCloseTypes(api),
      ...FOR_THE_SESSION,
    }),
  /** How a payment step can be paid: online or offline, each with the platform's label. */
  paymentModes: () =>
    queryOptions({
      queryKey: ['auction-model', 'payment-modes'] as const,
      queryFn: () => listPaymentModes(api),
      ...FOR_THE_SESSION,
    }),
  /** The currencies an auction can be priced in. */
  currencies: () =>
    queryOptions({
      queryKey: ['auction-model', 'currencies'] as const,
      queryFn: () => listCurrencies(api),
      ...FOR_THE_SESSION,
    }),
  /** The time zones an auction can use. */
  timeZones: () =>
    queryOptions({
      queryKey: ['auction-model', 'time-zones'] as const,
      queryFn: () => listTimeZones(api),
      ...FOR_THE_SESSION,
    }),
  /** The rounding modes of one currency: their examples are worked at its decimal places. */
  roundingModes: (currency: string) =>
    queryOptions({
      queryKey: ['auction-model', 'rounding-modes', currency] as const,
      queryFn: () => listRoundingModes(api, currency),
      ...FOR_THE_SESSION,
    }),
};
