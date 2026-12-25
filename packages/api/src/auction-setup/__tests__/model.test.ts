/** The model lists, against the answers recorded from the backend. */
import {
  CHOICE_LISTS,
  listChoices,
  listCurrencies,
  listRoundingModes,
  listTimeZones,
  type ChoiceList,
} from '../model';
import { setupClientAnswering } from './recorded';

const MODEL = '/api/v1/auctions/model';

/** Each list with the address it is read at and the names the backend answered, in its order. */
const LISTS: Record<ChoiceList, { at: string; names: string[] }> = {
  directions: { at: 'direction-types', names: ['FORWARD', 'REVERSE'] },
  accessibilities: { at: 'accessibility-types', names: ['PUBLIC', 'PRIVATE'] },
  auctionTypes: { at: 'auction-types', names: ['SIMPLE'] },
  unitTypes: { at: 'unit-types', names: ['SINGLE_UNIT', 'BUNDLE'] },
  offerVisibilities: {
    at: 'offer-visibility-types',
    names: ['FULL', 'PRICE', 'RANK', 'HIDDEN'],
  },
  participantVisibilities: {
    at: 'participant-identity-visibility-types',
    names: ['PUBLIC', 'ALIAS', 'HIDDEN'],
  },
  clockFormats: { at: 'clock-format-types', names: ['FIRST_ACCEPTANCE', 'LAST_REMAINING'] },
  clockThresholdActions: { at: 'clock-threshold-action-types', names: ['HOLD', 'CLOSE'] },
  missedDeadlineActions: {
    at: 'missed-deadline-action-types',
    names: ['END_AUCTION', 'AWAIT_DECISION'],
  },
  policyTypes: { at: 'policy-types', names: [] },
};

describe('a list of choices', () => {
  test.each(CHOICE_LISTS)(
    '%s: read at its address, names and labels in the platform’s order',
    async (list) => {
      const { at, names } = LISTS[list];
      const { api, backend } = setupClientAnswering(`model-${at}-200.json`);

      const choices = await listChoices(api, list);

      expect(backend.onlyCall.path).toBe(`${MODEL}/${at}`);
      expect(choices.length).toBeGreaterThan(0);
      for (const choice of choices) {
        expect(choice.name).toMatch(/^[A-Z_]+$/);
        expect(choice.label).not.toBe('');
      }
      if (names.length > 0) expect(choices.map((choice) => choice.name)).toEqual(names);
    },
  );

  test('a choice carries the platform’s words for it', async () => {
    const { api } = setupClientAnswering('model-participant-identity-visibility-types-200.json');

    const choices = await listChoices(api, 'participantVisibilities');

    expect(choices[1]).toEqual({ name: 'ALIAS', label: 'Alias and avatar only' });
  });

  test('the policy types hold the rules the setup screens add', async () => {
    const { api } = setupClientAnswering('model-policy-types-200.json');

    const names = (await listChoices(api, 'policyTypes')).map((choice) => choice.name);

    expect(names).toEqual(
      expect.arrayContaining([
        'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY',
        'PRICE_PROGRESSION_POLICY',
        'STEP_BASED_OFFER_PRICE_POLICY',
      ]),
    );
  });
});

describe('the lists that answer objects', () => {
  test('currencies: the code to send, the name, the symbol and the decimal places', async () => {
    const { api, backend } = setupClientAnswering('model-currencies-200.json');

    const currencies = await listCurrencies(api);

    expect(backend.onlyCall.path).toBe(`${MODEL}/currencies`);
    expect(currencies[0]).toEqual({
      value: 'INR',
      label: 'INR – Indian Rupee (₹)',
      symbol: '₹',
      decimals: 2,
    });
  });

  test('time zones: the zone to send, its name and offset, and which is the deployment’s', async () => {
    const { api, backend } = setupClientAnswering('model-time-zones-200.json');

    const zones = await listTimeZones(api);

    expect(backend.onlyCall.path).toBe(`${MODEL}/time-zones`);
    expect(zones.find((zone) => zone.defaultZone)).toEqual({
      value: 'Asia/Kolkata',
      label: 'India Standard Time – Kolkata',
      offset: '+05:30',
      defaultZone: true,
    });
  });

  test('rounding modes: asked for a currency, each with its explanation and examples', async () => {
    const { api, backend } = setupClientAnswering('model-monetary-rounding-modes-200.json');

    const modes = await listRoundingModes(api, 'INR');

    expect(backend.onlyCall.path).toBe(`${MODEL}/monetary-rounding-modes`);
    expect(backend.onlyCall.search).toBe('?currency=INR');
    expect(modes.map((mode) => mode.value)).toEqual(['HALF_UP', 'HALF_EVEN', 'UP', 'DOWN']);
    expect(modes[0]).toMatchObject({
      label: 'Nearest, halves up',
      recommended: true,
      examples: [
        { calculated: '24.671', rounded: '24.67' },
        { calculated: '24.675', rounded: '24.68' },
        { calculated: '24.685', rounded: '24.69' },
      ],
    });
  });
});
