import { basicsChangeSince } from '../basics';
import { initialWizardState, type BasicsState } from '../types';

const filled: BasicsState = {
  ...initialWizardState.basics,
  title: 'Vintage watch',
  description: 'A watch from 1962',
  currencyUnit: 'INR',
  timeZone: 'Asia/Kolkata',
  roundingMode: 'HALF_UP',
  unitType: 'SINGLE_UNIT',
  unitName: 'Watch',
  openingPrice: '10000',
  items: [{ id: 'listing-1', name: 'Watch', quantity: '1' }],
};

describe('what the Basics screen sends of a saved auction', () => {
  test('nothing changed: nothing to send', () => {
    expect(basicsChangeSince(filled, { ...filled })).toBeNull();
  });

  test('only the field the person changed, so a colleague’s change of another stays', () => {
    const change = basicsChangeSince(filled, { ...filled, title: ' Vintage wristwatch ' });

    expect(change).toEqual({ title: 'Vintage wristwatch' });
  });

  test('a description emptied is sent as none', () => {
    expect(basicsChangeSince(filled, { ...filled, description: '  ' })).toEqual({
      description: null,
    });
  });

  test('of the settings, only the one that changed', () => {
    const change = basicsChangeSince(filled, { ...filled, roundingMode: 'UP' });

    expect(change).toEqual({ settings: { roundingMode: 'UP' } });
  });

  test('the unit is sent whole when its price changed, with its id', () => {
    const change = basicsChangeSince(filled, { ...filled, openingPrice: '12000' }, 'unit-1');

    expect(change).toEqual({
      unit: {
        id: 'unit-1',
        type: 'SINGLE_UNIT',
        name: 'Watch',
        openingPrice: 12000,
        item: { id: 'listing-1', name: 'Watch', quantity: 1 },
      },
    });
  });

  test('direction and access are sent by their names', () => {
    const change = basicsChangeSince(filled, {
      ...filled,
      direction: 'REVERSE',
      accessibility: 'PRIVATE',
    });

    expect(change).toEqual({ direction: 'REVERSE', accessibility: 'PRIVATE' });
  });
});
