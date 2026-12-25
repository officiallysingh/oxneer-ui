import type { Auction } from '@oxneer/api';

import { auctionIn, refused } from '../../../testing/auction-testing';
import {
  NEW_OFFER_RULES,
  fieldProblemsOf,
  offerRulesInputOf,
  offerRulesRules,
  offerRulesValuesOf,
  type OfferRulesValues,
} from '../offer-rules';
import {
  NEW_SEALED_OFFERS,
  revisionsProblem,
  savedSealedOffersOf,
  sealedOfferInputOf,
  sealedOffersSummary,
  sealedRefusalOf,
} from '../sealed';

/** A violation as the backend writes it. */
const violation = (property: string, message: string) => ({
  code: '400',
  message,
  details: `Invalid value for property ${property}`,
});

const SEALED: OfferRulesValues = { ...NEW_OFFER_RULES, mechanism: 'SEALED' };

// As the backend reads a saved sealed auction back (recorded: auction-sealed-200.json).
const SAVED: Auction = {
  ...auctionIn('DRAFT'),
  protocol: {
    mechanism: { SEALED: 'Hidden offers by a deadline, opened together at auction end' },
    participantVisibility: { HIDDEN: 'Nothing of who the others are' },
    offerVisibility: { RANK: "Only the participant's own rank; never the winning price" },
  },
  policies: [
    {
      id: 's-1',
      name: 'Sealed Offer Policy',
      order: 1,
      type: { SEALED_OFFER_POLICY: 'Sealed Offer Policy' },
      revisions: 2,
      improvingOnly: false,
    },
    { id: 'w-1', type: { WINNER_DETERMINATION_POLICY: 'Winner Determination Policy' } },
  ] as Auction['policies'],
};

describe('how often a sealed offer may be replaced', () => {
  test('starts as once, by a better offer', () => {
    expect(NEW_SEALED_OFFERS).toEqual({ revisions: '1', improvingOnly: true });
    expect(NEW_OFFER_RULES).toMatchObject(NEW_SEALED_OFFERS);
  });

  test.each(['0', '1', '12'])('%s is a number of replacements', (revisions) => {
    expect(revisionsProblem(revisions)).toBeNull();
  });

  test.each(['', '-1', '1.5', 'two', '12345678901'])('“%s” is not', (revisions) => {
    expect(revisionsProblem(revisions)).toBe(
      'Give how many times an offer may be replaced: a whole number, 0 or more.',
    );
  });

  test('is sent as the sealed offer policy, the number as a number', () => {
    expect(sealedOfferInputOf({ revisions: '2', improvingOnly: false })).toEqual({
      type: 'SEALED_OFFER_POLICY',
      revisions: 2,
      improvingOnly: false,
    });
  });

  test.each([
    ['0', true, 'One sealed offer each; it is final'],
    ['0', false, 'One sealed offer each; it is final'],
    ['1', true, 'One sealed offer each; it may be replaced once, by a higher offer'],
    ['1', false, 'One sealed offer each; it may be replaced once'],
    ['3', true, 'One sealed offer each; it may be replaced 3 times, each time by a higher offer'],
    ['3', false, 'One sealed offer each; it may be replaced 3 times'],
  ])('%s replacements, improving only %s, in a line', (revisions, improvingOnly, line) => {
    expect(sealedOffersSummary({ revisions, improvingOnly }, 'FORWARD')).toBe(line);
  });

  test('in a purchase a better offer is a lower one', () => {
    expect(sealedOffersSummary({ revisions: '1', improvingOnly: true }, 'REVERSE')).toBe(
      'One sealed offer each; it may be replaced once, by a lower offer',
    );
  });

  test('a number that is not one yet says so in the line', () => {
    expect(sealedOffersSummary({ revisions: '', improvingOnly: true }, 'FORWARD')).toBe(
      'One sealed offer each',
    );
  });
});

describe('the sealed offer policy an auction has saved', () => {
  test('is read under its own id', () => {
    expect(savedSealedOffersOf(SAVED)).toEqual({ id: 's-1', revisions: '2', improvingOnly: false });
  });

  test('an auction without one has none', () => {
    expect(savedSealedOffersOf(auctionIn('DRAFT'))).toBeNull();
  });

  test('fills the form with the saved protocol', () => {
    expect(offerRulesValuesOf(SAVED)).toEqual({
      ...NEW_OFFER_RULES,
      mechanism: 'SEALED',
      offerVisibility: 'RANK',
      participantVisibility: 'HIDDEN',
      revisions: '2',
      improvingOnly: false,
    });
  });
});

describe('the first save of a sealed auction', () => {
  test('sends the protocol with the sealed offer policy, and no price rules', () => {
    expect(offerRulesInputOf({ ...SEALED, revisions: '0', improvingOnly: true })).toEqual({
      protocol: { mechanism: 'SEALED', offerVisibility: 'FULL', participantVisibility: 'ALIAS' },
      sealedOfferPolicy: { type: 'SEALED_OFFER_POLICY', revisions: 0, improvingOnly: true },
    });
  });

  test('is held back while the number of replacements is not one', () => {
    const checked = offerRulesRules.safeParse({ ...SEALED, revisions: '' });

    expect(checked.success).toBe(false);
    expect(checked.error?.issues).toEqual([
      expect.objectContaining({
        path: ['revisions'],
        message: 'Give how many times an offer may be replaced: a whole number, 0 or more.',
      }),
    ]);
  });

  test('an open auction is not held to it', () => {
    expect(offerRulesRules.safeParse({ ...NEW_OFFER_RULES, revisions: '' }).success).toBe(true);
  });

  test('what the backend refuses of the policy is shown where offers are replaced', () => {
    const error = refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
      violation('sealedOfferPolicy.revisions', 'must be greater than or equal to 0'),
    ]);

    expect(fieldProblemsOf(error, 'SEALED')).toEqual([
      { field: 'revisions', message: 'must be greater than or equal to 0' },
    ]);
  });

  test('rules the mechanism does not take are a problem of the sealed offers, not of price rules', () => {
    const error = refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
      violation('offerRulesPolicyForMechanism', 'Send the offer rules…'),
    ]);

    expect(fieldProblemsOf(error, 'SEALED')).toEqual([
      { field: 'revisions', message: 'Send the offer rules…' },
    ]);
  });
});

describe('a refused change of the saved sealed offer policy', () => {
  test('about one of its values is said with the name of the field', () => {
    const error = refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
      violation('revisions', 'must be greater than or equal to 0'),
    ]);

    expect(sealedRefusalOf(error)).toBe('Replacements allowed: must be greater than or equal to 0');
  });

  test.each(['policy-not-for-mechanism', 'required-policy-delete-not-allowed'])(
    '%s is said in the backend’s sentence',
    (code) => {
      expect(sealedRefusalOf(refused(409, code, 'The backend’s sentence'))).toBe(
        'The backend’s sentence',
      );
    },
  );

  test('anything else is not about the policy', () => {
    expect(sealedRefusalOf(refused(500, 'internal', 'Something broke'))).toBeNull();
    expect(sealedRefusalOf(new Error('offline'))).toBeNull();
  });
});
