import type { Auction } from '@oxneer/api';

import { auctionIn, refused } from '../../../testing/auction-testing';
import {
  NEW_PARTICIPATION,
  isParticipationSet,
  minimumFieldsOf,
  minimumPolicyInputOf,
  minimumProblemsOf,
  minimumRefusalOf,
  minimumSummary,
  participationProblemsOf,
  participationRules,
  participationValuesOf,
  preAuctionRulesInputOf,
  reminderLeadsChangeOf,
  reminderLeadsProblemOf,
  savedMinimumOf,
  savedReminderLeadsOf,
  type ParticipationValues,
} from '../participation';
import { newStepDraft } from '../workflow-steps';

/** A violation as the backend writes it. */
const violation = (property: string, message: string) => ({
  code: '400',
  message,
  details: `Invalid value for property ${property}`,
});

const MINIMUM_POLICY = {
  id: 'min-1',
  type: { MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY: 'Minimum Participants Requirement Policy' },
  phase: { PARTICIPATION: 'Applies before the Auction starts' },
  count: 4,
  preStartValidationDuration: 'PT1H',
};

const DRAFT = auctionIn('DRAFT');
const withParts = (parts: Record<string, unknown>) =>
  ({ ...DRAFT, ...parts }) as unknown as Auction;
const WITH_MINIMUM = withParts({ policies: [MINIMUM_POLICY] });
const WITH_LEADS = withParts({
  settings: {
    ...DRAFT.settings,
    reminderLeads: { preAuction: ['PT24H', 'PT2H'], postAuction: [] },
  },
});

const TERMS = {
  ...newStepDraft('TNC_FORM_STEP', 'a'),
  tncText: '<p>Be fair.</p>',
  deadline: 'PT24H',
};

const FILLED: ParticipationValues = {
  minimum: true,
  minimumCount: '4',
  minimumCheck: 'PT1H',
  steps: [TERMS],
  reminderLeads: ['PT24H', 'PT2H'],
};

describe('whether the phase is set', () => {
  test('not while it holds no policy, no step before the auction and no reminder lead', () => {
    expect(isParticipationSet(DRAFT)).toBe(false);
    // Policies of other screens and steps after the auction are not its own.
    expect(
      isParticipationSet(
        withParts({
          policies: [
            { id: 'r', type: { RESERVE_PRICE_POLICY: 'Reserve' }, phase: { CLEARING: 'c' } },
          ],
          workflow: [{ id: 's', phase: { POST_AUCTION: 'Post Auction' } }],
          settings: { ...DRAFT.settings, reminderLeads: { preAuction: [], postAuction: ['PT1H'] } },
        }),
      ),
    ).toBe(false);
  });

  test('once it holds any one of them', () => {
    expect(isParticipationSet(WITH_MINIMUM)).toBe(true);
    expect(isParticipationSet(WITH_LEADS)).toBe(true);
    expect(
      isParticipationSet(
        withParts({ workflow: [{ id: 's', phase: { PRE_AUCTION: 'Pre Auction' } }] }),
      ),
    ).toBe(true);
  });
});

describe('the minimum participants', () => {
  test('read back from their policy; a check of no time is at the start only', () => {
    expect(savedMinimumOf(WITH_MINIMUM)).toEqual({ id: 'min-1', count: 4, check: 'PT1H' });
    expect(savedMinimumOf(DRAFT)).toBeNull();
    expect(minimumFieldsOf({ count: 6, check: 'PT0S' })).toEqual({
      minimumCount: '6',
      minimumCheck: 'PT0S',
    });
    expect(minimumFieldsOf(null)).toEqual({ minimumCount: '2', minimumCheck: 'PT0S' });
  });

  test('are said in a line', () => {
    expect(minimumSummary({ count: 4, check: 'PT1H' })).toBe(
      'At least 4 participants, checked 1 hour before the start and again at the start',
    );
    expect(minimumSummary({ count: 1, check: 'PT0S' })).toBe(
      'At least 1 participant, checked at the start',
    );
  });

  test('need one participant or more, and a check at the start or five minutes before it', () => {
    const tooLate =
      'Check the participants at the start (leave the time empty) or at least 5 minutes before it';
    expect(minimumProblemsOf({ minimumCount: '4', minimumCheck: 'PT5M' })).toEqual({});
    expect(minimumProblemsOf({ minimumCount: '1', minimumCheck: 'PT0S' })).toEqual({});
    expect(minimumProblemsOf({ minimumCount: '0', minimumCheck: 'PT4M' })).toEqual({
      minimumCount: 'Give how many participants at least, 1 or more.',
      minimumCheck: tooLate,
    });
    expect(minimumProblemsOf({ minimumCount: '2.5', minimumCheck: 'PT0S' })).toEqual({
      minimumCount: 'Give how many participants at least, 1 or more.',
    });
  });

  test('are sent as a policy; a check at the start only is one of no time', () => {
    expect(minimumPolicyInputOf({ minimumCount: '4', minimumCheck: 'PT1H' })).toEqual({
      type: 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY',
      count: 4,
      preStartValidationDuration: 'PT1H',
    });
    expect(minimumPolicyInputOf({ minimumCount: '6', minimumCheck: '' })).toEqual({
      type: 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY',
      count: 6,
      preStartValidationDuration: 'PT0S',
    });
  });

  test('a refused change is said with the name of its field, or in the backend’s sentence', () => {
    expect(
      minimumRefusalOf(
        refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
          violation('count', 'must be greater than 0'),
          violation('checkAtStartOrEarlyEnough', 'Check the participants at the start'),
        ]),
      ),
    ).toBe(
      'At least: must be greater than 0 · Check also before the start: Check the participants at the start',
    );
    expect(
      minimumRefusalOf(
        refused(
          409,
          'policy-already-exists',
          'Minimum Participants Requirement Policy already exists in the Auction',
        ),
      ),
    ).toBe('Minimum Participants Requirement Policy already exists in the Auction');
    expect(minimumRefusalOf(new Error('offline'))).toBeNull();
  });
});

describe('the reminder leads', () => {
  test('read back from the auction’s settings, those before the auction', () => {
    expect(savedReminderLeadsOf(WITH_LEADS)).toEqual(['PT24H', 'PT2H']);
    expect(savedReminderLeadsOf(DRAFT)).toEqual([]);
  });

  test('are each longer than nothing, given once, and five at most', () => {
    expect(reminderLeadsProblemOf(['PT24H', 'PT2H'])).toBeNull();
    expect(reminderLeadsProblemOf([])).toBeNull();
    expect(reminderLeadsProblemOf(['PT24H', 'PT0S'])).toBe('A reminder lead must be longer than 0');
    // Two hours and 120 minutes are one lead.
    expect(reminderLeadsProblemOf(['PT2H', 'PT120M'])).toBe('Each reminder lead is given once');
    expect(reminderLeadsProblemOf(['PT1H', 'PT2H', 'PT3H', 'PT4H', 'PT5H', 'PT6H'])).toBe(
      'A phase takes at most 5 reminder leads',
    );
  });

  test('are sent whole when they differ from the saved ones, whatever their order', () => {
    expect(reminderLeadsChangeOf(['PT24H', 'PT2H'], ['PT24H', 'PT2H'])).toBeNull();
    expect(reminderLeadsChangeOf(['PT24H', 'PT2H'], ['PT120M', 'PT24H'])).toBeNull();
    expect(reminderLeadsChangeOf(['PT24H', 'PT2H'], ['PT24H'])).toEqual({
      reminderLeads: ['PT24H'],
    });
    // None left turns the reminders off.
    expect(reminderLeadsChangeOf(['PT24H'], [])).toEqual({ reminderLeads: [] });
  });
});

describe('the form', () => {
  test('of a new phase asks for nothing', () => {
    expect(NEW_PARTICIPATION).toEqual({
      minimum: false,
      minimumCount: '2',
      minimumCheck: 'PT0S',
      steps: [],
      reminderLeads: [],
    });
    expect(participationValuesOf(DRAFT)).toEqual(NEW_PARTICIPATION);
  });

  test('of a set phase holds its leads; its saved steps are no drafts', () => {
    expect(
      participationValuesOf(
        withParts({
          policies: [MINIMUM_POLICY],
          workflow: [{ id: 's', phase: { PRE_AUCTION: 'Pre Auction' } }],
          settings: WITH_LEADS.settings,
        }),
      ),
    ).toEqual({
      minimum: true,
      minimumCount: '4',
      minimumCheck: 'PT1H',
      steps: [],
      reminderLeads: ['PT24H', 'PT2H'],
    });
  });

  const problemsOf = (values: ParticipationValues, isSet = false) => {
    const checked = participationRules({ isSet }).safeParse(values);
    return checked.success
      ? {}
      : Object.fromEntries(
          checked.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
        );
  };

  test('is checked field by field before the first save', () => {
    expect(problemsOf(FILLED)).toEqual({});
    expect(problemsOf(NEW_PARTICIPATION)).toEqual({});
    expect(problemsOf({ ...FILLED, minimumCount: '0', reminderLeads: ['PT2H', 'PT2H'] })).toEqual({
      minimumCount: 'Give how many participants at least, 1 or more.',
      reminderLeads: 'Each reminder lead is given once',
    });
  });

  test('checks no minimum that is switched off, or that is a saved policy of its own', () => {
    expect(problemsOf({ ...FILLED, minimum: false, minimumCount: '0' })).toEqual({});
    expect(problemsOf({ ...FILLED, minimumCount: '0' }, true)).toEqual({});
  });

  test('is sent whole by the first save, each part only when it holds something', () => {
    expect(preAuctionRulesInputOf(FILLED)).toEqual({
      policies: [
        {
          type: 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY',
          count: 4,
          preStartValidationDuration: 'PT1H',
        },
      ],
      steps: [
        {
          type: 'TNC_FORM_STEP',
          name: 'Terms and conditions',
          description: 'Read and accept the terms and conditions of this auction.',
          mandatory: true,
          deadline: 'PT24H',
          tncText: '<p>Be fair.</p>',
        },
      ],
      reminderLeads: ['PT24H', 'PT2H'],
    });
    expect(preAuctionRulesInputOf({ ...NEW_PARTICIPATION, reminderLeads: ['PT1H'] })).toEqual({
      reminderLeads: ['PT1H'],
    });
  });

  test('with nothing in it sends nothing: participants join directly', () => {
    expect(preAuctionRulesInputOf(NEW_PARTICIPATION)).toBeNull();
  });
});

describe('a refused first save', () => {
  test('is shown at the field of each refused property, in the backend’s sentence', () => {
    const error = refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
      violation('policies[0].count', 'must be greater than 0'),
      violation('policies[0].checkAtStartOrEarlyEnough', 'Check the participants at the start'),
      violation('reminderLeads[1]', 'A reminder lead must be longer than 0'),
      violation('reminderLeads', 'Each reminder lead is given once'),
    ]);

    expect(participationProblemsOf(error, FILLED)).toEqual([
      { field: 'minimumCount', message: 'must be greater than 0' },
      { field: 'minimumCheck', message: 'Check the participants at the start' },
      { field: 'reminderLeads', message: 'A reminder lead must be longer than 0' },
      { field: 'reminderLeads', message: 'Each reminder lead is given once' },
    ]);
  });

  test('about a step is said at the steps, with the name of the step', () => {
    const error = refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
      violation('steps[0].textOrFileGiven', 'Terms and conditions need a text or an uploaded file'),
      violation('steps', 'TnC Form Step is given more than once, an Auction can have only one'),
    ]);

    expect(participationProblemsOf(error, FILLED)).toEqual([
      {
        field: 'steps',
        message: 'Terms and conditions: Terms and conditions need a text or an uploaded file',
      },
      {
        field: 'steps',
        message: 'TnC Form Step is given more than once, an Auction can have only one',
      },
    ]);
  });

  test('a second step of a kind taken once is said at the steps by its code', () => {
    expect(
      participationProblemsOf(
        refused(409, 'workflow-step-already-exists', 'TnC Form Step already exists in the Auction'),
        FILLED,
      ),
    ).toEqual([{ field: 'steps', message: 'TnC Form Step already exists in the Auction' }]);
  });

  test('about something else is not the form’s own', () => {
    expect(
      participationProblemsOf(refused(409, 'auction-setup-frozen', 'Published'), FILLED),
    ).toEqual([]);
    expect(participationProblemsOf(new Error('offline'), FILLED)).toEqual([]);
  });
});
