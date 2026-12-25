/**
 * The model lists of the auction setup: the choices a screen offers, each a name with the
 * platform's label. A screen writes no such list itself (guide, "Model lists (dropdowns)").
 * Any signed-in user may read them, and they change only with a new version of the backend.
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { dataOf } from '../versioned';
import { labelOf, nameOf, type Labelled } from '../wire';
import type { EntryCloseTypeName } from './status';

/** The lists that answer name-label pairs, by what they offer. */
const CHOICE_LIST_PATHS = {
  directions: '/api/v1/auctions/model/direction-types',
  accessibilities: '/api/v1/auctions/model/accessibility-types',
  auctionTypes: '/api/v1/auctions/model/auction-types',
  unitTypes: '/api/v1/auctions/model/unit-types',
  offerVisibilities: '/api/v1/auctions/model/offer-visibility-types',
  participantVisibilities: '/api/v1/auctions/model/participant-identity-visibility-types',
  clockFormats: '/api/v1/auctions/model/clock-format-types',
  clockThresholdActions: '/api/v1/auctions/model/clock-threshold-action-types',
  missedDeadlineActions: '/api/v1/auctions/model/missed-deadline-action-types',
  policyTypes: '/api/v1/auctions/model/policy-types',
} as const;

export type ChoiceList = keyof typeof CHOICE_LIST_PATHS;
export const CHOICE_LISTS = Object.keys(CHOICE_LIST_PATHS) as ChoiceList[];

/** One thing to choose: the name a request sends, and the platform's words for it. */
export interface Choice {
  name: string;
  label: string;
}

/** The choices of one list, in the platform's order. */
export async function listChoices(api: Api, list: ChoiceList): Promise<Choice[]> {
  const answer = await api.GET(CHOICE_LIST_PATHS[list]);
  const pairs = dataOf(answer) as Labelled<string>[];
  return pairs.map((pair) => ({ name: nameOf(pair), label: labelOf(pair) }));
}

export type EntryCloseType = Labelled<EntryCloseTypeName>;

/** The three answers to "until when can people enter?", each with the platform's sentence. */
export async function listEntryCloseTypes(api: Api): Promise<EntryCloseType[]> {
  const answer = await api.GET('/api/v1/auctions/model/entry-close-types');
  return dataOf(answer) as EntryCloseType[];
}

/** A sub-category an auction can be listed under, with the category it belongs to. */
export type SubCategoryOption = Schemas['SubCategoryVM'];

/**
 * Every sub-category of the master data, each with its category: what the Basics screen offers
 * in two steps, categories first (setup.md, "Master: categories and sub-categories").
 */
export async function listSubCategories(api: Api): Promise<SubCategoryOption[]> {
  const answer = await api.GET('/api/v1/master/sub-categories', {
    // Without it a sub-category does not say which category it belongs to.
    params: { header: { 'x-expand': true } },
  });
  return dataOf(answer);
}

/** A currency an auction can be priced in: its code, name, symbol and decimal places. */
export type CurrencyOption = Schemas['CurrencyOption'];
/** A time zone an auction can use. `defaultZone` marks the deployment's. */
export type TimeZoneOption = Schemas['TimeZoneOption'];
/** A way to round a calculated amount, with the platform's explanation and worked examples. */
export type RoundingModeOption = Schemas['RoundingModeOption'];

export async function listCurrencies(api: Api): Promise<CurrencyOption[]> {
  return dataOf(await api.GET('/api/v1/auctions/model/currencies'));
}

export async function listTimeZones(api: Api): Promise<TimeZoneOption[]> {
  return dataOf(await api.GET('/api/v1/auctions/model/time-zones'));
}

/** The rounding modes a currency allows; the examples are worked at its decimal places. */
export async function listRoundingModes(api: Api, currency: string): Promise<RoundingModeOption[]> {
  const answer = await api.GET('/api/v1/auctions/model/monetary-rounding-modes', {
    params: { query: { currency } },
  });
  return dataOf(answer);
}
