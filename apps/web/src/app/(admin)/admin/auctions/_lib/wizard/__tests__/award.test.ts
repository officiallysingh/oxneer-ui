import type { Auction } from '@oxneer/api';

import { auctionIn, refused } from '../../../testing/auction-testing';
import {
  NEW_AWARD,
  awardFactsOf,
  awardPolicyRefusalOf,
  awardProblemsOf,
  awardRules,
  awardSettingsChangeOf,
  awardValuesOf,
  canOffersTie,
  confirmationSummary,
  hasMandatoryStep,
  isAwardSet,
  isTieRuleLeftBehind,
  postAuctionRulesInputOf,
  savedConfirmationOf,
  savedTieBreakingOf,
  savedWinnerRuleOf,
  tieBreakingSummary,
  winnerInShort,
  winnerRuleInputOf,
  winnerRuleNameProblemOf,
  winnerRuleWords,
  type AwardSettings,
  type AwardValues,
} from '../award';
import { newStepDraft } from '../workflow-steps';

/** A violation as the backend writes it. */
const violation = (property: string, message: string) => ({
  code: '400',
  message,
  details: `Invalid value for property ${property}`,
});

const CLEARING = { CLEARING: 'Applies after the auction has completed' };
const WINNER_RULE = {
  id: 'w1',
  name: 'Winner Determination Policy',
  type: { WINNER_DETERMINATION_POLICY: 'Winner Determination Policy' },
  phase: CLEARING,
  pricing: { FIRST_PRICE: 'First price' },
};
const RESERVE = {
  id: 'r1',
  type: { RESERVE_PRICE_POLICY: 'Reserve Price Policy' },
  phase: CLEARING,
};
const EARLIEST = {
  id: 't1',
  name: 'Earliest offer wins a tie',
  type: { EARLIEST_OFFER_TIE_BREAKING_POLICY: 'Earliest Offer Tie Breaking Policy' },
  phase: CLEARING,
};
const CONFIRMATION = {
  id: 'c1',
  name: 'Award confirmation',
  type: { AWARD_CONFIRMATION_POLICY: 'Award Confirmation Policy' },
  phase: CLEARING,
  confirmWithin: 'PT24H',
  onLapse: { AWARD: 'The winner is awarded' },
};

const DRAFT = auctionIn('DRAFT');
const withParts = (parts: Record<string, unknown>) =>
  ({ ...DRAFT, policies: [WINNER_RULE, RESERVE], ...parts }) as unknown as Auction;
const settingsWith = (more: Record<string, unknown>) => ({
  ...DRAFT.settings,
  reminderLeads: { preAuction: [], postAuction: [] },
  ...more,
});
const protocolOf = (mechanism: string, format?: string) => ({
  mechanism: { [mechanism]: mechanism },
  ...(format ? { format: { [format]: format } } : {}),
});

const BANK = { ...newStepDraft('BANK_DETAIL_FORM_STEP', 'b'), mandatory: false };
const PAYMENT = { ...newStepDraft('POST_AUCTION_PAYMENT_STEP', 'p'), deadline: 'PT72H' };

const FILLED: AwardValues = {
  tieBreaking: 'RANDOM_TIE_BREAKING_POLICY',
  confirmation: true,
  confirmWithin: 'PT24H',
  onLapse: 'AWARD',
  steps: [PAYMENT, BANK],
  reminderLeads: ['PT24H', 'PT2H'],
  missedDeadlineAction: 'AWAIT_DECISION',
};

describe('whether offers can tie', () => {
  test('in a sealed auction and in a last remaining clock only', () => {
    expect(canOffersTie(withParts({ protocol: protocolOf('SEALED') }))).toBe(true);
    expect(canOffersTie(withParts({ protocol: protocolOf('CLOCKED', 'LAST_REMAINING') }))).toBe(
      true,
    );
    expect(canOffersTie(withParts({ protocol: protocolOf('CLOCKED', 'FIRST_ACCEPTANCE') }))).toBe(
      false,
    );
    expect(canOffersTie(withParts({ protocol: protocolOf('OPEN') }))).toBe(false);
  });

  test('is not known before the offer rules are saved', () => {
    expect(canOffersTie(withParts({ protocol: null }))).toBe(false);
  });
});

describe('whether the phase is set', () => {
  test('not by the winner rule and the reserve price, which come with the auction', () => {
    expect(isAwardSet(withParts({}))).toBe(false);
    // Steps and leads before the auction are not its own.
    expect(
      isAwardSet(
        withParts({
          workflow: [{ id: 's', phase: { PRE_AUCTION: 'Pre Auction' } }],
          settings: settingsWith({ reminderLeads: { preAuction: ['PT1H'], postAuction: [] } }),
        }),
      ),
    ).toBe(false);
  });

  test('by a policy of its own, a step after the auction or a reminder lead for the winner', () => {
    expect(isAwardSet(withParts({ policies: [WINNER_RULE, EARLIEST] }))).toBe(true);
    expect(isAwardSet(withParts({ policies: [WINNER_RULE, CONFIRMATION] }))).toBe(true);
    expect(
      isAwardSet(withParts({ workflow: [{ id: 's', phase: { POST_AUCTION: 'Post Auction' } }] })),
    ).toBe(true);
    expect(
      isAwardSet(
        withParts({
          settings: settingsWith({ reminderLeads: { preAuction: [], postAuction: ['PT2H'] } }),
        }),
      ),
    ).toBe(true);
  });
});

describe('what the auction has saved', () => {
  const SET = withParts({
    policies: [EARLIEST, WINNER_RULE, CONFIRMATION],
    settings: settingsWith({
      reminderLeads: { preAuction: ['PT1H'], postAuction: ['PT24H', 'PT2H'] },
      missedDeadlineAction: { AWAIT_DECISION: 'The auction waits for the auctioneer' },
    }),
  });

  test('is read as the tie rule, the confirmation, the winner’s leads and the choice', () => {
    expect(savedTieBreakingOf(SET)).toEqual({
      id: 't1',
      type: 'EARLIEST_OFFER_TIE_BREAKING_POLICY',
    });
    expect(savedConfirmationOf(SET)).toEqual({
      id: 'c1',
      confirmWithin: 'PT24H',
      onLapse: 'AWARD',
    });
    expect(awardValuesOf(SET)).toEqual({
      tieBreaking: 'EARLIEST_OFFER_TIE_BREAKING_POLICY',
      confirmation: true,
      confirmWithin: 'PT24H',
      onLapse: 'AWARD',
      steps: [],
      reminderLeads: ['PT24H', 'PT2H'],
      missedDeadlineAction: 'AWAIT_DECISION',
    });
  });

  test('is a new form where the auction holds nothing of the phase', () => {
    expect(savedTieBreakingOf(withParts({}))).toBeNull();
    expect(savedConfirmationOf(withParts({}))).toBeNull();
    expect(awardValuesOf(withParts({}))).toEqual(NEW_AWARD);
    expect(NEW_AWARD).toEqual({
      tieBreaking: '',
      confirmation: false,
      confirmWithin: 'PT24H',
      onLapse: 'FAIL',
      steps: [],
      reminderLeads: [],
      missedDeadlineAction: '',
    });
  });
});

describe('the words of the screen', () => {
  test('say who wins by the way the auction runs', () => {
    expect(winnerRuleWords('FORWARD')).toBe('The highest bid wins and pays its own price');
    expect(winnerRuleWords('REVERSE')).toBe('The lowest ask wins and is paid its own price');
  });

  test('say how a tie is broken', () => {
    expect(tieBreakingSummary('EARLIEST_OFFER_TIE_BREAKING_POLICY')).toBe(
      'The earliest offer wins a tie',
    );
    expect(tieBreakingSummary('RANDOM_TIE_BREAKING_POLICY')).toBe('A tie is broken at random');
  });

  test('say by when the award is confirmed and what a lapse does', () => {
    expect(confirmationSummary({ confirmWithin: 'PT24H', onLapse: 'FAIL' })).toBe(
      'You confirm the award within 24 hours of the close; an undecided award ends the auction without a winner',
    );
    expect(confirmationSummary({ confirmWithin: 'PT90M', onLapse: 'AWARD' })).toBe(
      'You confirm the award within 1 hour 30 minutes of the close; an undecided award goes to the winner',
    );
  });
});

describe('the award in short, for the summary at the side', () => {
  test('says who wins by the way the auction runs', () => {
    expect(winnerInShort('FORWARD')).toBe('The highest bid · own price');
    expect(winnerInShort('REVERSE')).toBe('The lowest ask · own price');
  });

  test('says the tie rule and the confirmation the auction has saved', () => {
    const saved = withParts({
      protocol: protocolOf('SEALED'),
      policies: [EARLIEST, WINNER_RULE, CONFIRMATION],
    });

    expect(awardFactsOf(saved)).toEqual({
      tie: 'The earliest offer wins a tie',
      confirmation: 'You confirm within 24 hours',
    });
  });

  test('says that a tie rule is still to choose where offers can tie, and nothing of ties where they can’t', () => {
    expect(awardFactsOf(withParts({ protocol: protocolOf('SEALED') }))).toEqual({
      tie: 'No tie rule yet',
      confirmation: 'Awarded at the close',
    });
    expect(awardFactsOf(withParts({ protocol: protocolOf('OPEN') })).tie).toBeNull();
  });
});

describe('the saved policies of the award, changed on their own', () => {
  test('the winner rule is read with its id, its name and its description', () => {
    const described = { ...WINNER_RULE, description: 'Winner Determination Policy' };

    expect(savedWinnerRuleOf(withParts({ policies: [described] }))).toEqual({
      id: 'w1',
      name: 'Winner Determination Policy',
      description: 'Winner Determination Policy',
    });
    expect(savedWinnerRuleOf(withParts({ policies: [] }))).toBeNull();
  });

  test('a new name is sent with the rule whole: a name or a description left out would be reset', () => {
    const saved = { id: 'w1', name: 'Winner Determination Policy', description: 'As it was' };

    expect(winnerRuleInputOf(saved, '  Highest bid wins ')).toEqual({
      type: 'WINNER_DETERMINATION_POLICY',
      name: 'Highest bid wins',
      description: 'As it was',
      pricing: 'FIRST_PRICE',
    });
  });

  test('a name is needed, and kept to 100 characters', () => {
    expect(winnerRuleNameProblemOf('Highest bid wins')).toBeNull();
    expect(winnerRuleNameProblemOf('   ')).toBe('Give the rule a name.');
    expect(winnerRuleNameProblemOf('x'.repeat(100))).toBeNull();
    expect(winnerRuleNameProblemOf('x'.repeat(101))).toBe('Keep the name to 100 characters.');
  });

  test('a tie rule is left behind where the saved offer rules no longer let offers tie', () => {
    expect(
      isTieRuleLeftBehind(withParts({ protocol: protocolOf('OPEN'), policies: [EARLIEST] })),
    ).toBe(true);
    expect(
      isTieRuleLeftBehind(
        withParts({ protocol: protocolOf('CLOCKED', 'FIRST_ACCEPTANCE'), policies: [EARLIEST] }),
      ),
    ).toBe(true);
    expect(
      isTieRuleLeftBehind(withParts({ protocol: protocolOf('SEALED'), policies: [EARLIEST] })),
    ).toBe(false);
    expect(isTieRuleLeftBehind(withParts({ protocol: protocolOf('OPEN') }))).toBe(false);
  });

  test('a refusal about one of them is said in the backend’s sentence', () => {
    const TWICE =
      'This auction already breaks a tie with Earliest Offer Tie Breaking Policy: delete it before adding Random Tie Breaking Policy';

    expect(awardPolicyRefusalOf(refused(409, 'tie-breaking-already-set', TWICE))).toBe(TWICE);
    expect(
      awardPolicyRefusalOf(
        refused(
          409,
          'policy-already-exists',
          'Award Confirmation Policy already exists in the Auction',
        ),
      ),
    ).toBe('Award Confirmation Policy already exists in the Auction');
    // The policy calls name a property without the first save's `policies[0].` before it.
    expect(
      awardPolicyRefusalOf(
        refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
          violation('confirmWithin', 'must be longer than or equal to 1 milli'),
        ]),
      ),
    ).toBe('Confirm within: must be longer than or equal to 1 milli');
    expect(awardPolicyRefusalOf(refused(403, 'access-denied', 'No'))).toBeNull();
  });
});

describe('the rules of the form', () => {
  const problemsOf = (values: AwardValues, isSet = false) => {
    const checked = awardRules({ isSet }).safeParse(values);
    return checked.success
      ? {}
      : Object.fromEntries(checked.error.issues.map((issue) => [issue.path[0], issue.message]));
  };

  test('ask for nothing: an award without a confirmation, a step or a reminder is whole', () => {
    expect(problemsOf(NEW_AWARD)).toEqual({});
    expect(problemsOf(FILLED)).toEqual({});
  });

  test('a confirmation needs a time of more than nothing', () => {
    expect(problemsOf({ ...FILLED, confirmWithin: 'PT0S' })).toEqual({
      confirmWithin: 'Give how long you have to confirm the award, more than 0.',
    });
    // Not asked for, its time is not looked at.
    expect(problemsOf({ ...FILLED, confirmation: false, confirmWithin: '' })).toEqual({});
    // Once the phase is set it is a saved policy with an editor of its own.
    expect(problemsOf({ ...FILLED, confirmWithin: 'PT0S' }, true)).toEqual({});
  });

  test('the reminder leads are checked as before the auction', () => {
    expect(problemsOf({ ...FILLED, reminderLeads: ['PT2H', 'PT120M'] })).toEqual({
      reminderLeads: 'Each reminder lead is given once',
    });
  });
});

describe('the first save', () => {
  test('sends the tie rule, the confirmation, the steps, the leads and the choice together', () => {
    expect(postAuctionRulesInputOf(FILLED, { canTie: true })).toEqual({
      policies: [
        { type: 'RANDOM_TIE_BREAKING_POLICY', name: 'A tie is broken at random' },
        {
          type: 'AWARD_CONFIRMATION_POLICY',
          name: 'Award confirmation',
          confirmWithin: 'PT24H',
          onLapse: 'AWARD',
        },
      ],
      steps: [
        expect.objectContaining({ type: 'POST_AUCTION_PAYMENT_STEP', deadline: 'PT72H' }),
        expect.objectContaining({ type: 'BANK_DETAIL_FORM_STEP', phase: 'POST_AUCTION' }),
      ],
      reminderLeads: ['PT24H', 'PT2H'],
      missedDeadlineAction: 'AWAIT_DECISION',
    });
  });

  test('sends no tie rule where offers can’t tie, and no choice without a mandatory step', () => {
    const rules = postAuctionRulesInputOf({ ...FILLED, steps: [BANK] }, { canTie: false });

    expect(rules?.policies?.map((policy) => policy.type)).toEqual(['AWARD_CONFIRMATION_POLICY']);
    expect(rules).not.toHaveProperty('missedDeadlineAction');
  });

  test('sends each part only when it holds something, and nothing at all for an award as it comes', () => {
    expect(postAuctionRulesInputOf(NEW_AWARD, { canTie: true })).toBeNull();
    expect(
      postAuctionRulesInputOf({ ...NEW_AWARD, reminderLeads: ['PT2H'] }, { canTie: true }),
    ).toEqual({ reminderLeads: ['PT2H'] });
    // A mandatory step whose question is not answered yet goes without the answer.
    expect(postAuctionRulesInputOf({ ...NEW_AWARD, steps: [PAYMENT] }, { canTie: true })).toEqual({
      steps: [expect.objectContaining({ type: 'POST_AUCTION_PAYMENT_STEP' })],
    });
  });

  test('a step is mandatory or the question of a missed deadline is not asked', () => {
    expect(hasMandatoryStep([BANK])).toBe(false);
    expect(hasMandatoryStep([BANK, PAYMENT])).toBe(true);
    expect(hasMandatoryStep([])).toBe(false);
  });
});

describe('a later save of the phase’s own settings', () => {
  const SAVED: AwardSettings = { reminderLeads: ['PT24H'], missedDeadlineAction: 'END_AUCTION' };

  test('sends what differs: the leads whole, the choice by its name', () => {
    expect(
      awardSettingsChangeOf(
        SAVED,
        { reminderLeads: ['PT24H', 'PT2H'], missedDeadlineAction: 'AWAIT_DECISION' },
        { asksMissedDeadline: true },
      ),
    ).toEqual({ reminderLeads: ['PT24H', 'PT2H'], missedDeadlineAction: 'AWAIT_DECISION' });
    expect(
      awardSettingsChangeOf(
        SAVED,
        { reminderLeads: [], missedDeadlineAction: 'END_AUCTION' },
        { asksMissedDeadline: true },
      ),
    ).toEqual({ reminderLeads: [] });
  });

  test('sends nothing when nothing differs: the same leads written another way are the same', () => {
    expect(
      awardSettingsChangeOf(
        SAVED,
        { reminderLeads: ['PT1440M'], missedDeadlineAction: 'END_AUCTION' },
        { asksMissedDeadline: true },
      ),
    ).toBeNull();
  });

  test('never sends the choice while no step is mandatory, nor an unanswered one', () => {
    expect(
      awardSettingsChangeOf(
        { reminderLeads: [], missedDeadlineAction: '' },
        { reminderLeads: [], missedDeadlineAction: 'END_AUCTION' },
        { asksMissedDeadline: false },
      ),
    ).toBeNull();
    expect(
      awardSettingsChangeOf(
        SAVED,
        { reminderLeads: ['PT24H'], missedDeadlineAction: '' },
        { asksMissedDeadline: true },
      ),
    ).toBeNull();
  });
});

describe('a refused first save', () => {
  const invalid = (...violations: ReturnType<typeof violation>[]) =>
    refused(400, 'method-argument-not-valid-exception', 'Request validation failed', violations);

  test('is said at the field of each refused property', () => {
    const problems = awardProblemsOf(
      invalid(
        violation('policies[1].confirmWithin', 'must be longer than or equal to 1 milli'),
        violation(
          'steps[0].postAuctionDeadlineGiven',
          'After the auction a mandatory step and every payment need a deadline',
        ),
        violation('reminderLeads', 'Each reminder lead is given once'),
        violation(
          'missedDeadlineActionWithMandatoryStep',
          'What a missed deadline does is chosen only with a mandatory post-auction step',
        ),
      ),
      FILLED,
    );

    expect(problems).toEqual([
      { field: 'confirmWithin', message: 'must be longer than or equal to 1 milli' },
      {
        field: 'steps',
        message: 'Payment: After the auction a mandatory step and every payment need a deadline',
      },
      { field: 'reminderLeads', message: 'Each reminder lead is given once' },
      {
        field: 'missedDeadlineAction',
        message: 'What a missed deadline does is chosen only with a mandatory post-auction step',
      },
    ]);
  });

  test('about the tie rule is said at it, in the backend’s sentence', () => {
    for (const code of [
      'policy-not-for-mechanism',
      'tie-breaking-already-set',
      'tie-break-needs-another-round',
    ]) {
      expect(awardProblemsOf(refused(409, code, 'Says why.'), FILLED)).toEqual([
        { field: 'tieBreaking', message: 'Says why.' },
      ]);
    }
  });

  test('about the steps as a whole is said at the steps', () => {
    for (const code of [
      'price-heads-above-full-price',
      'payment-head-forward-only',
      'payment-head-amount-too-precise',
      'workflow-step-already-exists',
      'managed-type-deleted',
    ]) {
      expect(awardProblemsOf(refused(409, code, 'Says why.'), FILLED)).toEqual([
        { field: 'steps', message: 'Says why.' },
      ]);
    }
  });

  test('is not the form’s to say when it is about something else', () => {
    expect(awardProblemsOf(refused(409, 'auction-setup-frozen', 'Published.'), FILLED)).toEqual([]);
    expect(awardProblemsOf(new Error('offline'), FILLED)).toEqual([]);
    expect(awardProblemsOf(invalid(violation('title', 'must not be blank')), FILLED)).toEqual([]);
  });
});
