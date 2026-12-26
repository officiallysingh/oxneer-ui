/** @jest-environment node */
import {
  ApiProblem,
  type Auction,
  type AuctionStatusName,
  type InvitationStatusName,
  type Participant,
} from '@oxneer/api';

import { P, viewerOf, type Permission } from '@/lib/permissions';

import type { StepDetail } from '../participant-detail';
import {
  confirmQuestionOf,
  rejectWarningOf,
  stepActions,
  stepRefusalOf,
  type StepMoment,
} from '../step-actions';

const START = '2026-12-20T10:00:00+05:30';
const BEFORE_THE_START = Date.parse('2026-12-19T10:00:00+05:30');
const AFTER_THE_START = Date.parse('2026-12-20T10:30:00+05:30');

function viewerWith(permissions: readonly Permission[]) {
  return viewerOf({ username: 'viewer', permissions: [...permissions] } as Parameters<
    typeof viewerOf
  >[0]);
}

const REVIEWER = viewerWith([P.participants.reviewSteps]);

function auction(
  status: AuctionStatusName,
  more: { entryClosesAt?: string | null; missedDeadlineAction?: string } = {},
): Auction {
  return {
    id: 'a1',
    status: { type: { [status]: status } },
    schedule: { startTime: START },
    entryClosesAt: more.entryClosesAt === undefined ? START : more.entryClosesAt,
    settings: {
      timeZone: 'Asia/Kolkata',
      missedDeadlineAction: more.missedDeadlineAction
        ? { [more.missedDeadlineAction]: more.missedDeadlineAction }
        : null,
    },
  } as unknown as Auction;
}

function moment(status: AuctionStatusName = 'PUBLISHED', now = BEFORE_THE_START): StepMoment {
  return { auction: auction(status), now };
}

function participant(invitation: InvitationStatusName = 'NA'): Participant {
  return {
    id: 'p1',
    name: 'Asha Rao',
    username: 'asha',
    invitation: { status: { [invitation]: invitation } },
  } as unknown as Participant;
}

/** A deposit before the auction that waits for the auctioneer: each test changes what it is about. */
function step(more: Partial<StepDetail> = {}): StepDetail {
  return {
    stepId: 's1',
    awardId: null,
    name: 'Earnest money deposit',
    type: 'PRE_AUCTION_PAYMENT_STEP',
    phase: 'PRE_AUCTION',
    mandatory: true,
    participantOnly: false,
    state: 'SUBMITTED',
    due: null,
    doneForThemAt: null,
    rejectionReason: null,
    evidence: null,
    latePayment: null,
    duplicatePayment: null,
    latePaymentDeclinedAt: null,
    hasForm: false,
    takesFiles: true,
    updatedAt: null,
    history: [],
    ...more,
  };
}

const WINNERS_STEP = step({
  name: 'Winning amount',
  type: 'POST_AUCTION_PAYMENT_STEP',
  phase: 'POST_AUCTION',
  awardId: 'award-1',
});

describe('stepActions', () => {
  it('offers to confirm and to reject a submitted step, in that order', () => {
    expect(stepActions(step(), participant(), moment(), REVIEWER)).toEqual([
      { action: 'confirm', enabled: true },
      { action: 'reject', enabled: true },
    ]);
  });

  it('offers neither without the permission to review steps', () => {
    const viewer = viewerWith([P.participants.read, P.participants.updateSteps]);

    expect(stepActions(step(), participant(), moment(), viewer)).toEqual([]);
  });

  it.each(['PENDING', 'REJECTED', 'SKIPPED', 'COMPLETED'] as const)(
    'offers neither for a step that is %s',
    (state) => {
      expect(stepActions(step({ state }), participant(), moment(), REVIEWER)).toEqual([]);
    },
  );

  it.each(['INVITED', 'ANNOUNCED', 'DECLINED', 'EXPIRED', 'CANCELLED', 'REVOKED'] as const)(
    'offers neither for someone whose invitation reads %s: nobody works on their steps',
    (invitation) => {
      expect(stepActions(step(), participant(invitation), moment(), REVIEWER)).toEqual([]);
    },
  );

  it('offers both for someone who accepted their invitation', () => {
    const actions = stepActions(step(), participant('ACCEPTED'), moment(), REVIEWER);

    expect(actions.map((state) => state.enabled)).toEqual([true, true]);
  });

  describe('a step before the auction', () => {
    it('is reviewed while a live auction can still be entered', () => {
      const later = '2026-12-20T11:00:00+05:30';
      const still = { auction: auction('LIVE', { entryClosesAt: later }), now: AFTER_THE_START };

      expect(stepActions(step(), participant(), still, REVIEWER).every((s) => s.enabled)).toBe(
        true,
      );
    });

    it('is shown but no longer reviewed once the entry has closed, with when it closed', () => {
      const closed = moment('LIVE', AFTER_THE_START);

      const actions = stepActions(step(), participant(), closed, REVIEWER);

      expect(actions).toEqual([
        {
          action: 'confirm',
          enabled: false,
          reason:
            'Entry to this auction closed on 20 Dec 2026, 10:00 AM IST: a step before the auction is confirmed or rejected only until then.',
        },
        { action: 'reject', enabled: false, reason: expect.stringContaining('Entry to this') },
      ]);
    });

    it('is no longer reviewed in the moment between the start time and the auction turning live', () => {
      const aboutToRun = moment('PUBLISHED', AFTER_THE_START);

      const [confirm] = stepActions(step(), participant(), aboutToRun, REVIEWER);

      expect(confirm).toMatchObject({ enabled: false });
    });

    it('is reviewed after the start of a published auction whose entry closes later', () => {
      const later = '2026-12-20T11:00:00+05:30';
      const open = {
        auction: auction('PUBLISHED', { entryClosesAt: later }),
        now: AFTER_THE_START,
      };

      expect(stepActions(step(), participant(), open, REVIEWER)[0]).toMatchObject({
        enabled: true,
      });
    });

    it.each(['CLOSED', 'AWARDED', 'SETTLED', 'CANCELLED', 'FAILED', 'UNFULFILLED'] as const)(
      'is no longer reviewed once the auction is %s',
      (status) => {
        const [confirm, reject] = stepActions(step(), participant(), moment(status), REVIEWER);

        expect(confirm).toEqual({
          action: 'confirm',
          enabled: false,
          reason:
            'A step before the auction is confirmed or rejected only while the auction can be entered.',
        });
        expect(reject).toMatchObject({ enabled: false });
      },
    );
  });

  describe('a winner’s step', () => {
    it.each(['AWARDED', 'SETTLED'] as const)('is reviewed while the auction is %s', (status) => {
      const actions = stepActions(WINNERS_STEP, participant(), moment(status), REVIEWER);

      expect(actions.map((state) => state.enabled)).toEqual([true, true]);
    });

    it('is no longer reviewed once the auction ended unfulfilled', () => {
      const [confirm] = stepActions(WINNERS_STEP, participant(), moment('UNFULFILLED'), REVIEWER);

      expect(confirm).toEqual({
        action: 'confirm',
        enabled: false,
        reason: 'A winner’s step is confirmed or rejected only while the auction is awarded.',
      });
    });

    it('does not depend on the entry’s close', () => {
      const awarded = moment('AWARDED', AFTER_THE_START);

      expect(stepActions(WINNERS_STEP, participant(), awarded, REVIEWER)[0]).toMatchObject({
        enabled: true,
      });
    });
  });
});

describe('confirmQuestionOf', () => {
  it('asks by the step’s and the person’s name, and says what confirming does before the auction', () => {
    expect(confirmQuestionOf(step(), 'Asha Rao')).toEqual({
      title: 'Confirm “Earnest money deposit” of Asha Rao?',
      description:
        'The step then counts as completed. With every mandatory step completed, Asha Rao may make offers.',
    });
  });

  it('says of an optional step only that it then counts', () => {
    expect(confirmQuestionOf(step({ mandatory: false }), 'Asha Rao').description).toBe(
      'The step then counts as completed.',
    );
  });

  it('says of a winner’s step that the last mandatory one settles the auction', () => {
    expect(confirmQuestionOf(WINNERS_STEP, 'Asha Rao').description).toBe(
      'The step then counts as completed. If it is the winner’s last mandatory step, the auction is settled.',
    );
  });
});

describe('rejectWarningOf', () => {
  it('has nothing to warn of for a step before the auction', () => {
    expect(rejectWarningOf(step(), auction('PUBLISHED'))).toBeNull();
  });

  it('has nothing to warn of for a winner’s optional step', () => {
    const optional = { ...WINNERS_STEP, mandatory: false };

    expect(rejectWarningOf(optional, auction('AWARDED'))).toBeNull();
  });

  it('warns that an auction which ends on a missed deadline ends at once', () => {
    const ends = auction('AWARDED', { missedDeadlineAction: 'END_AUCTION' });

    expect(rejectWarningOf(WINNERS_STEP, ends)).toBe(
      'If the deadline of this step has passed, the winner can’t submit it again, and the auction ends unfulfilled at once. That can’t be undone.',
    );
  });

  it('says that the auctioneer decides where the auction waits', () => {
    const waits = auction('AWARDED', { missedDeadlineAction: 'AWAIT_DECISION' });

    expect(rejectWarningOf(WINNERS_STEP, waits)).toBe(
      'If the deadline of this step has passed, the winner can’t submit it again: the auction stays awarded and waits for your decision.',
    );
  });

  it('warns of the ending where the setting can’t be read', () => {
    expect(rejectWarningOf(WINNERS_STEP, auction('AWARDED'))).toContain(
      'the winner can’t submit it again',
    );
  });
});

describe('stepRefusalOf', () => {
  const refused = (status: number, code: string, detail: string, violations: object[] = []) =>
    new ApiProblem({ status, code, title: 'x', detail, violations } as ConstructorParameters<
      typeof ApiProblem
    >[0]);

  it('puts a refused reason at its field', () => {
    const problem = refused(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [{ field: 'reason', message: 'A reason has 5 to 255 characters' }],
    );

    expect(stepRefusalOf(problem, 'Asha Rao')).toEqual({
      kind: 'reason',
      text: 'A reason has 5 to 255 characters',
    });
  });

  it.each([
    [
      'step-review-needs-submission',
      'Only a submitted step is confirmed or rejected, and this one is Completed',
    ],
    [
      'step-auction-not-published',
      'A step before the Auction can be worked on only while the Auction can be entered, currently it is Cancelled',
    ],
    [
      'step-participant-not-taking-part',
      'The participant does not take part in the Auction yet (invitation: Invited)',
    ],
    ['auction-entry-closed', 'This Auction can no longer be entered: its entry closed at 20 Dec'],
    ['step-review-after-start', 'The Auction started at 20 Dec'],
    ['step-auction-not-awarded', 'Not awarded'],
    ['settlement-step-winner-only', 'Only the winner'],
  ])('says %s in the backend’s sentence, to be read again', (code, detail) => {
    expect(stepRefusalOf(refused(409, code, detail), 'Asha Rao')).toEqual({
      kind: 'moved',
      text: detail,
    });
  });

  it('words what the backend says without a name', () => {
    expect(
      stepRefusalOf(
        refused(404, 'workflow-step-not-found', 'Requested Workflow Step not found'),
        'Asha Rao',
      ),
    ).toEqual({ kind: 'moved', text: 'This step is no longer one of Asha Rao’s steps.' });
    expect(stepRefusalOf(refused(404, 'participant-not-found', 'Not found'), 'Asha Rao')).toEqual({
      kind: 'moved',
      text: 'Asha Rao is no longer a participant of this auction.',
    });
    expect(stepRefusalOf(refused(409, 'participation-revoked', 'Revoked'), 'Asha Rao')).toEqual({
      kind: 'moved',
      text: 'The participation of Asha Rao was revoked: nothing is worked on for them any more.',
    });
  });

  it('leaves what the app says itself, and what nobody expected, to the caller', () => {
    expect(
      stepRefusalOf(refused(403, 'authorization-denied-exception', 'Access Denied'), 'x'),
    ).toBeNull();
    expect(stepRefusalOf(refused(500, 'internal', 'Boom'), 'x')).toBeNull();
    expect(stepRefusalOf(new Error('offline'), 'x')).toBeNull();
  });
});
