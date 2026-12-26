/** @jest-environment node */
import type { InvitationStatusName, Participant, Step, StepStateName } from '@oxneer/api';

import {
  displayNameOf,
  eligibilityOf,
  progressInWords,
  participantsStillMove,
  progressParts,
  firstStepWaiting,
  stepCountsOf,
  takesPart,
  whyNotTakingPart,
} from '../people';

function progressOn(stepId: string, state: StepStateName) {
  return { stepId, state: { [state]: state }, stepType: { FORM_STEP: 'Form' }, history: [] };
}

function participant(
  invitation: InvitationStatusName,
  states: Record<string, StepStateName> = {},
  more: Partial<Participant> = {},
): Participant {
  return {
    id: 'p1',
    name: 'Asha Rao',
    username: 'asha',
    emailId: 'asha@example.com',
    existingUser: true,
    invitation: { status: { [invitation]: invitation }, statusChangedAt: '2026-12-01T10:00:00Z' },
    stepProgress: Object.entries(states).map(([stepId, state]) => progressOn(stepId, state)),
    ...more,
  } as unknown as Participant;
}

function step(id: string, phase: 'PRE_AUCTION' | 'POST_AUCTION', mandatory: boolean): Step {
  return { id, name: id, phase: { [phase]: phase }, mandatory } as unknown as Step;
}

const STEPS = [
  step('terms', 'PRE_AUCTION', true),
  step('deposit', 'PRE_AUCTION', true),
  step('survey', 'PRE_AUCTION', false),
  step('payment', 'POST_AUCTION', true),
];

describe('takesPart', () => {
  it.each(['ACCEPTED', 'NA'] as const)('someone whose invitation is %s takes part', (status) => {
    expect(takesPart(participant(status))).toBe(true);
    expect(whyNotTakingPart(participant(status))).toBeNull();
  });

  it.each([
    ['INVITED', 'Has not accepted the invitation yet'],
    ['ANNOUNCED', 'Has not joined yet'],
    ['DECLINED', 'Declined the invitation'],
    ['EXPIRED', 'The invitation expired'],
    ['CANCELLED', 'The invitation was cancelled'],
    ['REVOKED', 'Participation revoked'],
  ] as const)('someone whose invitation is %s does not, and the row says why', (status, why) => {
    expect(takesPart(participant(status))).toBe(false);
    expect(whyNotTakingPart(participant(status))).toBe(why);
  });

  it('nobody takes part without an invitation the backend names', () => {
    expect(takesPart({ id: 'p1' } as Participant)).toBe(false);
  });
});

describe('eligibilityOf', () => {
  it('eligible: takes part and every mandatory step before the auction is completed', () => {
    const asha = participant('ACCEPTED', { terms: 'COMPLETED', deposit: 'COMPLETED' });

    expect(eligibilityOf(asha, STEPS)).toBe('eligible');
  });

  it('an optional step and a step after the auction do not count', () => {
    const asha = participant('NA', {
      terms: 'COMPLETED',
      deposit: 'COMPLETED',
      survey: 'PENDING',
      payment: 'PENDING',
    });

    expect(eligibilityOf(asha, STEPS)).toBe('eligible');
  });

  it.each(['PENDING', 'SUBMITTED', 'REJECTED', 'SKIPPED'] as const)(
    'a mandatory step that is %s does not count as done',
    (state) => {
      const asha = participant('ACCEPTED', { terms: 'COMPLETED', deposit: state });

      expect(eligibilityOf(asha, STEPS)).toBe('not-eligible');
    },
  );

  it('a mandatory step that was never opened for the participant is not done', () => {
    expect(eligibilityOf(participant('ACCEPTED', { terms: 'COMPLETED' }), STEPS)).toBe(
      'not-eligible',
    );
  });

  it('who does not take part is not eligible, whatever their steps say', () => {
    const invited = participant('INVITED', { terms: 'COMPLETED', deposit: 'COMPLETED' });

    expect(eligibilityOf(invited, STEPS)).toBe('not-eligible');
  });

  it('with no mandatory step before the auction, taking part is enough', () => {
    expect(eligibilityOf(participant('NA'), [step('payment', 'POST_AUCTION', true)])).toBe(
      'eligible',
    );
  });

  it('is not known while the steps of the auction are not read, or may not be', () => {
    const asha = participant('ACCEPTED', { terms: 'COMPLETED' });

    expect(eligibilityOf(asha, undefined)).toBe('unknown');
  });
});

describe('stepCountsOf and progressInWords', () => {
  it('counts the steps opened for the participant by their state', () => {
    const counts = stepCountsOf(
      participant('ACCEPTED', {
        a: 'COMPLETED',
        b: 'COMPLETED',
        c: 'SUBMITTED',
        d: 'REJECTED',
        e: 'SKIPPED',
        f: 'PENDING',
      }),
    );

    expect(counts).toEqual({ total: 6, done: 2, waiting: 1, rejected: 1, skipped: 1 });
  });

  it('says how many are done, and what waits for the auctioneer', () => {
    expect(progressInWords({ total: 4, done: 3, waiting: 1, rejected: 0, skipped: 0 })).toBe(
      '3 of 4 steps done, 1 waiting for you',
    );
    expect(progressInWords({ total: 1, done: 1, waiting: 0, rejected: 0, skipped: 0 })).toBe(
      '1 of 1 step done',
    );
    expect(progressInWords({ total: 3, done: 0, waiting: 0, rejected: 1, skipped: 1 })).toBe(
      '0 of 3 steps done, 1 rejected, 1 skipped',
    );
  });

  it('says so when no step was opened: an invitation that is not answered opens none to work on', () => {
    expect(progressInWords(stepCountsOf(participant('CANCELLED')))).toBe('No steps');
  });

  it('gives the count and each thing beside it as a part of its own, so a line breaks between them', () => {
    expect(progressParts({ total: 4, done: 1, waiting: 1, rejected: 1, skipped: 0 })).toEqual([
      '1 of 4 steps done',
      '1 waiting for you',
      '1 rejected',
    ]);
    expect(progressParts({ total: 0, done: 0, waiting: 0, rejected: 0, skipped: 0 })).toEqual([
      'No steps',
    ]);
    expect(stepCountsOf({ id: 'p1' } as Participant).total).toBe(0);
  });
});

describe('firstStepWaiting', () => {
  it('names the first step that waits for the auctioneer, in the order of the steps', () => {
    const asha = participant('ACCEPTED', {
      terms: 'COMPLETED',
      profile: 'SUBMITTED',
      deposit: 'SUBMITTED',
    });

    expect(firstStepWaiting(asha)).toBe('profile');
  });

  it('names none where nothing waits', () => {
    expect(firstStepWaiting(participant('ACCEPTED', { terms: 'COMPLETED' }))).toBeUndefined();
    expect(firstStepWaiting({ id: 'p1' } as Participant)).toBeUndefined();
  });
});

describe('displayNameOf', () => {
  it('is the name, else the username, else the email they were invited at', () => {
    expect(displayNameOf(participant('ACCEPTED'))).toBe('Asha Rao');
    expect(displayNameOf(participant('ACCEPTED', {}, { name: null }))).toBe('asha');
    expect(displayNameOf(participant('INVITED', {}, { name: null, username: null }))).toBe(
      'asha@example.com',
    );
  });

  it('says so when the backend shows the caller nothing of the person', () => {
    const hidden = participant('NA', {}, { name: ' ', username: null, emailId: null });

    expect(displayNameOf(hidden)).toBe('Unnamed participant');
  });
});

describe('participantsStillMove', () => {
  it.each(['PUBLISHED', 'LIVE', 'CLOSED', 'AWARDED'] as const)(
    'is true while the auction is %s',
    (status) => {
      expect(participantsStillMove(status)).toBe(true);
    },
  );

  it('is true on a settled auction: the winner’s optional steps and late money are still worked on', () => {
    expect(participantsStillMove('SETTLED')).toBe(true);
  });

  it.each(['CANCELLED', 'FAILED', 'UNFULFILLED'] as const)(
    'is false once the auction is %s',
    (status) => {
      expect(participantsStillMove(status)).toBe(false);
    },
  );
});
