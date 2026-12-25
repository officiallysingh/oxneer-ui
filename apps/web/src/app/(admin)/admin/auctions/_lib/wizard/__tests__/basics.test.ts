import { problemOfAnswer, type Auctioneer } from '@oxneer/api';

import {
  auctionCreationOf,
  basicsChangeSince,
  basicsRefusalOnFields,
  isAuctioneerRefusal,
  startEmailLeadOf,
  startEmailOf,
  startEmailProblem,
  tagCannotBeAdded,
  tagProblem,
  tagProblemWhileTyping,
} from '../basics';
import { initialWizardState, type BasicsState } from '../types';

const person = (username: string, firstName = 'Kiran'): Auctioneer => ({
  username,
  firstName,
  lastName: 'Shah',
  emailId: `${username}@example.com`,
  enabled: true,
  deleted: false,
});

const MOBILES = { id: 'sub-1', name: 'Mobiles', categoryId: 'cat-1', categoryName: 'Electronics' };
const VANS = { id: 'sub-2', name: 'Vans', categoryId: 'cat-2', categoryName: 'Vehicles' };

const filled: BasicsState = {
  ...initialWizardState.basics,
  auctioneers: [person('kiran.shah')],
  subCategories: [MOBILES],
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

  test('a description emptied is not sent: the backend cannot remove one (BF-20-05)', () => {
    expect(basicsChangeSince(filled, { ...filled, description: '  ' })).toBeNull();
  });

  test('a description added to an auction that had none is sent', () => {
    const without = { ...filled, description: '' };

    expect(basicsChangeSince(without, { ...without, description: 'A watch from 1962' })).toEqual({
      description: 'A watch from 1962',
    });
  });

  test('the tags are sent whole, and an empty list removes them', () => {
    const tagged = { ...filled, tags: ['watch', 'vintage'] };

    expect(basicsChangeSince(tagged, { ...tagged, tags: ['watch'] })).toEqual({ tags: ['watch'] });
    expect(basicsChangeSince(tagged, { ...tagged, tags: [] })).toEqual({ tags: [] });
  });

  test('the start email: minutes before, at the start, and off as null', () => {
    const before = basicsChangeSince(filled, {
      ...filled,
      startEmail: 'BEFORE',
      startEmailMinutes: '30',
    });
    const withEmail: BasicsState = { ...filled, startEmail: 'BEFORE', startEmailMinutes: '30' };

    expect(before).toEqual({ settings: { startEmailLead: 'PT30M' } });
    expect(basicsChangeSince(withEmail, { ...withEmail, startEmail: 'AT_START' })).toEqual({
      settings: { startEmailLead: 'PT0S' },
    });
    expect(basicsChangeSince(withEmail, { ...withEmail, startEmail: 'OFF' })).toEqual({
      settings: { startEmailLead: null },
    });
  });

  test('minutes typed while the email is off change nothing', () => {
    expect(basicsChangeSince(filled, { ...filled, startEmailMinutes: '45' })).toBeNull();
  });

  test('of the settings, only the one that changed', () => {
    const change = basicsChangeSince(filled, { ...filled, roundingMode: 'UP' });

    expect(change).toEqual({ settings: { roundingMode: 'UP' } });
  });

  test('the unit is sent whole when its price changed, and without an id: the backend ignores one', () => {
    const change = basicsChangeSince(filled, { ...filled, openingPrice: '12000' });

    expect(change).toEqual({
      unit: {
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

describe('the auctioneers of a saved auction', () => {
  test('left as they are, they are not sent', () => {
    const sameInAnotherOrder = {
      ...filled,
      auctioneers: [person('meera.nair'), person('kiran.shah')],
    };
    const saved = { ...filled, auctioneers: [person('kiran.shah'), person('meera.nair')] };

    expect(basicsChangeSince(saved, sameInAnotherOrder)).toBeNull();
  });

  test('someone added: the whole list of usernames is sent, sorted, and nothing else', () => {
    const change = basicsChangeSince(filled, {
      ...filled,
      auctioneers: [person('meera.nair'), person('kiran.shah')],
    });

    expect(change).toEqual({ settings: { auctioneers: ['kiran.shah', 'meera.nair'] } });
  });
});

describe('what a saved auction is listed under', () => {
  test('left as it is, in whatever order, it is not sent', () => {
    const saved = { ...filled, subCategories: [MOBILES, VANS] };

    expect(basicsChangeSince(saved, { ...saved, subCategories: [VANS, MOBILES] })).toBeNull();
  });

  test('one added: the ids are sent whole, and nothing else', () => {
    const change = basicsChangeSince(filled, { ...filled, subCategories: [VANS, MOBILES] });

    expect(change).toEqual({ subCategories: ['sub-1', 'sub-2'] });
  });

  test('one taken out: the ids that stay are sent', () => {
    const saved = { ...filled, subCategories: [MOBILES, VANS] };

    expect(basicsChangeSince(saved, { ...saved, subCategories: [VANS] })).toEqual({
      subCategories: ['sub-2'],
    });
  });
});

describe('a new auction as the backend takes it', () => {
  test('texts, settings with the auctioneers, sub-categories, tags and the unit', () => {
    const creation = auctionCreationOf({
      ...filled,
      referenceId: ' REF-1 ',
      tags: ['watch'],
      startEmail: 'BEFORE',
      startEmailMinutes: '10',
    });

    expect(creation).toEqual({
      type: 'SIMPLE',
      title: 'Vintage watch',
      description: 'A watch from 1962',
      referenceId: 'REF-1',
      direction: 'FORWARD',
      accessibility: 'PUBLIC',
      settings: {
        currency: 'INR',
        timeZone: 'Asia/Kolkata',
        roundingMode: 'HALF_UP',
        startEmailLead: 'PT10M',
        auctioneers: ['kiran.shah'],
      },
      subCategories: ['sub-1'],
      tags: ['watch'],
      unit: {
        type: 'SINGLE_UNIT',
        name: 'Watch',
        openingPrice: 10000,
        item: { id: 'listing-1', name: 'Watch', quantity: 1 },
      },
    });
  });

  test('no email about the start: the lead is left out, not sent as null', () => {
    const creation = auctionCreationOf(filled);

    expect(creation?.settings).not.toHaveProperty('startEmailLead');
  });

  test('a reserve price goes with it as a margin on the opening price', () => {
    const creation = auctionCreationOf({
      ...filled,
      reserveEnabled: true,
      reserveAmount: '12000',
      reserveVisibility: 'HIDDEN',
    });

    expect(creation?.reservePricePolicy).toMatchObject({
      type: 'RESERVE_PRICE_POLICY',
      basis: 'AMOUNT_BASED',
      value: 2000,
    });
  });

  test('without a listing there is no unit, and nothing to create', () => {
    expect(auctionCreationOf({ ...filled, items: [] })).toBeNull();
  });
});

describe('a tag', () => {
  test.each(['ab', 'apple', 'used phone', 'A1', '0123456789'])('"%s" is one', (tag) => {
    expect(tagProblem(tag)).toBeNull();
  });

  test.each(['a', 'much too long', 'two  spaces', ' apple', 'apple!', 'café', ''])(
    '"%s" is none',
    (tag) => {
      expect(tagProblem(tag)).toContain('2 to 10 letters or digits');
    },
  );

  test('one the auction already has is not added again, whatever its case', () => {
    expect(tagCannotBeAdded('Apple', ['apple'])).toBe('"Apple" is already a tag of this auction.');
  });

  test('a sixteenth is not added', () => {
    const fifteen = Array.from({ length: 15 }, (_, index) => `tag${index}`);

    expect(tagCannotBeAdded('one more', fifteen)).toBe('An auction has at most 15 tags.');
  });

  test('while it is typed, only what can no longer become a tag is said', () => {
    expect(tagProblemWhileTyping('a')).toBeNull();
    expect(tagProblemWhileTyping('used ')).toBeNull();
    expect(tagProblemWhileTyping('apple!')).toContain('is no tag');
    expect(tagProblemWhileTyping('far too long a tag')).toContain('is no tag');
  });
});

describe('the email about the start', () => {
  test('the saved lead as the form holds it', () => {
    expect(startEmailOf(undefined)).toEqual({ startEmail: 'OFF', startEmailMinutes: '' });
    expect(startEmailOf('PT0S')).toEqual({ startEmail: 'AT_START', startEmailMinutes: '' });
    expect(startEmailOf('PT10M')).toEqual({ startEmail: 'BEFORE', startEmailMinutes: '10' });
    // The backend may write sixty minutes as an hour.
    expect(startEmailOf('PT1H')).toEqual({ startEmail: 'BEFORE', startEmailMinutes: '60' });
  });

  test('what is sent reads back as it was chosen', () => {
    const chosen = { startEmail: 'BEFORE', startEmailMinutes: '90' } as const;

    expect(startEmailOf(startEmailLeadOf(chosen))).toEqual(chosen);
  });

  test('at least five whole minutes before the start', () => {
    expect(startEmailProblem('BEFORE', '5')).toBeNull();
    expect(startEmailProblem('BEFORE', '4')).toContain('at least 5');
    expect(startEmailProblem('BEFORE', '')).toContain('at least 5');
    expect(startEmailProblem('BEFORE', '7.5')).toContain('whole minutes');
    // What is sent is read digit by digit: "1e1" would go out as one minute, not ten.
    expect(startEmailProblem('BEFORE', '1e1')).toContain('whole minutes');
    expect(startEmailProblem('BEFORE', ' 10 ')).toBeNull();
    expect(startEmailLeadOf({ startEmail: 'BEFORE', startEmailMinutes: ' 10 ' })).toBe('PT10M');
    expect(startEmailProblem('OFF', '')).toBeNull();
    expect(startEmailProblem('AT_START', '1')).toBeNull();
  });
});

describe('a refusal of the save, on the field it is about', () => {
  const refusal = (status: number, code: string, detail: string, violations: unknown[] = []) =>
    problemOfAnswer(status, { status, code, title: 'Refused', detail, violations });
  const violation = (property: string, message: string) => ({
    code: '400',
    message,
    details: `Invalid value for property ${property}`,
  });

  test('a title another auction has: on the title, in the backend’s sentence', () => {
    const problem = refusal(409, 'conflict', 'An auction with this title already exists');

    expect(basicsRefusalOnFields(problem)).toEqual({
      errors: { title: 'An auction with this title already exists' },
      allShown: true,
    });
  });

  test('a reference another auction has: on the reference', () => {
    const problem = refusal(409, 'conflict', 'An auction with this reference already exists');

    expect(basicsRefusalOnFields(problem).errors).toEqual({
      referenceId: 'An auction with this reference already exists',
    });
  });

  test('a description another auction has names no field (BF-00-17): it is said beside the form', () => {
    const problem = refusal(409, 'conflict', 'The request conflicts with existing data');

    expect(basicsRefusalOnFields(problem)).toEqual({ errors: {}, allShown: false });
  });

  test('violations go to their fields: tags once, the start email, the opening price', () => {
    const tagRule = 'must be 2 to 10 letters or digits, words separated by single spaces';
    const problem = refusal(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [
        violation('tags[]', tagRule),
        violation('tags[]', tagRule),
        violation(
          'settings.startEmailLeadAllowed',
          'The email about the start comes at the start or at least 5 minutes before it',
        ),
        violation('unit.openingPrice', 'Opening price must be greater than 0'),
      ],
    );

    expect(basicsRefusalOnFields(problem)).toEqual({
      errors: {
        tags: tagRule,
        startEmail: 'The email about the start comes at the start or at least 5 minutes before it',
        openingPrice: 'Opening price must be greater than 0',
      },
      allShown: true,
    });
  });

  test('a violation of something the form has no field for is left to be said beside it', () => {
    const problem = refusal(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [violation('type', 'must not be null')],
    );

    expect(basicsRefusalOnFields(problem)).toEqual({ errors: {}, allShown: false });
  });

  test('too many sub-categories: the backend’s sentence where they are chosen', () => {
    const sentence = 'An auction is listed under 1 to 15 sub categories';
    const problem = refusal(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [violation('subCategories', sentence)],
    );

    expect(basicsRefusalOnFields(problem)).toEqual({
      errors: { subCategories: sentence },
      allShown: true,
    });
  });

  test.each([
    [
      'unit-opening-price-too-precise',
      'The opening price ₹100.005 has more decimals than the currency allows (2)',
      'openingPrice',
    ],
    ['listing-not-enough-quantity-available', 'Not enough quantity available for auction', 'items'],
    [
      'unit-update-type-mismatch',
      "The auction's unit is of type Single Item (Atomic): an update never makes it one of type Bundle of identical or different items (Atomic)",
      'unitType',
    ],
    [
      // On this screen the only policy with an amount is the reserve price.
      'policy-amount-too-precise',
      'The amount ₹5000.005 of Reserve Price Policy has more decimals than the currency allows (2)',
      'reserveAmount',
    ],
    [
      'reserve-price-not-with-first-acceptance',
      'A first acceptance clock takes no reserve price',
      'reserveAmount',
    ],
  ])('409 %s: the backend’s sentence on the field that answers it', (code, detail, field) => {
    expect(basicsRefusalOnFields(refusal(409, code, detail))).toEqual({
      errors: { [field]: detail },
      allShown: true,
    });
  });

  test.each([
    ['unit.name', 'size must be between 3 and 255', 'unitName'],
    ['unit.openingPrice', 'Opening price must be greater than 0', 'openingPrice'],
    ['unit.item.quantity', 'Quantity must be at least 1', 'items'],
    ['unit.items[].quantity', 'Quantity must be at least 1', 'items'],
    ['unit.items', 'must not be empty', 'items'],
    [
      'unitOffered',
      'An auction takes a single unit or a bundle: a multi unit is not available yet',
      'unitType',
    ],
  ])('a violation of %s is shown on its field', (property, message, field) => {
    const problem = refusal(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [violation(property, message)],
    );

    expect(basicsRefusalOnFields(problem)).toEqual({
      errors: { [field]: message },
      allShown: true,
    });
  });

  test('too many or no auctioneers: the violation is shown on the picker', () => {
    const problem = refusal(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [violation('settings.auctioneers', 'size must be between 1 and 10')],
    );

    expect(basicsRefusalOnFields(problem)).toEqual({
      errors: { auctioneers: 'size must be between 1 and 10' },
      allShown: true,
    });
  });

  test.each([
    [
      404,
      'auctioneer-not-found',
      'No user dev.menon to name as an auctioneer: give the username of an existing user',
    ],
    [409, 'auctioneer-disabled', "User asha.rao is disabled and can't be named as an auctioneer"],
    [409, 'auctioneer-lacks-permission', "User pooja.iyer can't be named as an auctioneer: …"],
  ])(
    '%i %s: the backend’s sentence, which names the user, on the picker',
    (status, code, detail) => {
      const problem = refusal(status, code, detail);

      expect(isAuctioneerRefusal(problem)).toBe(true);
      expect(basicsRefusalOnFields(problem)).toEqual({
        errors: { auctioneers: detail },
        allShown: true,
      });
    },
  );

  test('a sub-category the backend no longer has: its sentence where they are chosen', () => {
    const sentence =
      'Sub-category 65f014c3e9dc326dd15edef7 does not exist. Choose a sub-category from the list and try again';

    expect(basicsRefusalOnFields(refusal(404, 'auction-sub-category-not-found', sentence))).toEqual(
      { errors: { subCategories: sentence }, allShown: true },
    );
  });

  test('a refusal the form has no field for is said beside the form', () => {
    const problem = refusal(409, 'auction-not-in-draft', 'The auction is no draft any more');

    expect(basicsRefusalOnFields(problem).allShown).toBe(false);
  });
});
