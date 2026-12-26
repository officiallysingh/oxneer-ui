import type { Auction, OwnParticipant, OwnStepState } from '@oxneer/api';

import { at, NOW } from '../../_testing/auction-fixture';
import { checklistOf, entryOf, nextToDo, stepsLeftOf, type ChecklistStep } from '../step-checklist';

const TERMS = 'terms';
const PROFILE = 'profile';
const COMPANY = 'company';
const BANK = 'bank';
const DEPOSIT = 'deposit';
const PRICE = 'price';

interface StepPart {
  mandatory?: boolean;
  deadline?: string;
  mode?: 'ONLINE' | 'OFFLINE';
  manualApproval?: boolean;
  phase?: 'PRE_AUCTION' | 'POST_AUCTION';
}

function step(id: string, type: string, order: number, part: StepPart = {}) {
  const { mode, phase = 'PRE_AUCTION', mandatory = true, ...rest } = part;
  return {
    id,
    name: id,
    order,
    mandatory,
    type: { [type]: type },
    phase: { [phase]: phase },
    ...(mode ? { mode: { [mode]: mode } } : {}),
    ...rest,
  };
}

/** The steps of the auction the backend was asked about: one of each kind, in its order. */
const STEPS = [
  step(TERMS, 'TNC_FORM_STEP', 1),
  step(PROFILE, 'PARTICIPATION_FORM_STEP', 2, { manualApproval: true }),
  step(COMPANY, 'FORM_STEP', 3, { mandatory: false }),
  step(BANK, 'BANK_DETAIL_FORM_STEP', 4, { mandatory: false, deadline: 'PT30M' }),
  step(DEPOSIT, 'PRE_AUCTION_PAYMENT_STEP', 5, { mode: 'OFFLINE' }),
  step(PRICE, 'POST_AUCTION_PAYMENT_STEP', 1, { mode: 'OFFLINE', phase: 'POST_AUCTION' }),
];

function auction(part: Record<string, unknown> = {}): Auction {
  return {
    id: 'a1',
    status: { type: { PUBLISHED: 'Published' } },
    schedule: { startTime: at(2), endTime: at(3) },
    entryClosesAt: at(2),
    workflow: STEPS,
    ...part,
  } as unknown as Auction;
}

type Progress = Partial<Record<string, OwnStepState>>;

function record(
  states: Progress,
  extra: Record<string, Record<string, unknown>> = {},
  invitation = 'NA',
): OwnParticipant {
  return {
    id: 'p1',
    invitation: { status: { [invitation]: invitation } },
    stepProgress: Object.entries(states).map(([stepId, state]) => ({
      stepId,
      state: { [state as string]: state },
      history: [],
      ...extra[stepId],
    })),
  } as unknown as OwnParticipant;
}

const ALL_PENDING: Progress = {
  [TERMS]: 'PENDING',
  [PROFILE]: 'PENDING',
  [COMPANY]: 'PENDING',
  [BANK]: 'PENDING',
  [DEPOSIT]: 'PENDING',
};

const before = (states: Progress, part: Record<string, unknown> = {}, now = NOW) =>
  checklistOf(auction(part), record(states), now).before;
const entry = (list: ChecklistStep[], id: string) => list.find((one) => one.step.id === id)!;

describe('the checklist', () => {
  test('lists the steps of each phase in the auctioneer’s order, numbered from 1', () => {
    const shuffled = auction({ workflow: [...STEPS].reverse() });

    const { before: first, after } = checklistOf(shuffled, record(ALL_PENDING), NOW);

    expect(first.map((one) => one.step.id)).toEqual([TERMS, PROFILE, COMPANY, BANK, DEPOSIT]);
    expect(first.map((one) => one.number)).toEqual([1, 2, 3, 4, 5]);
    expect(after.map((one) => [one.step.id, one.number])).toEqual([[PRICE, 1]]);
  });

  test('names each step’s kind', () => {
    expect(before(ALL_PENDING).map((one) => one.kind)).toEqual([
      'TNC_FORM_STEP',
      'PARTICIPATION_FORM_STEP',
      'FORM_STEP',
      'BANK_DETAIL_FORM_STEP',
      'PRE_AUCTION_PAYMENT_STEP',
    ]);
  });

  test('an auction without steps has an empty checklist', () => {
    expect(checklistOf(auction({ workflow: null }), null, NOW)).toEqual({ before: [], after: [] });
  });
});

describe('someone who only reads the steps', () => {
  test.each([
    ['a visitor', null],
    ['someone invited who has not answered', record(ALL_PENDING, {}, 'INVITED')],
    ['someone only told about the auction', record(ALL_PENDING, {}, 'ANNOUNCED')],
    ['someone whose participation was revoked', record(ALL_PENDING, {}, 'REVOKED')],
  ])('%s: no state, nothing to do, nothing to skip', (_who, theirs) => {
    const list = checklistOf(auction(), theirs, NOW).before;

    for (const one of list) {
      expect(one.state).toBeNull();
      expect(one.progress).toBeNull();
      expect(one.work).toEqual({ how: 'NONE', why: 'NOT_TAKING_PART' });
      expect(one.canSkip).toBe(false);
      expect(one.waitsFor).toEqual([]);
    }
  });

  test('they still read until when each step is due', () => {
    const list = checklistOf(auction(), null, NOW).before;

    expect(entry(list, TERMS).dueAt).toBe(at(2));
    expect(entry(list, BANK).dueAt).toBe(at(1.5));
  });
});

describe('how a step is sent, by its state', () => {
  test('pending: completed (POST)', () => {
    expect(entry(before(ALL_PENDING), TERMS).work).toEqual({ how: 'COMPLETE' });
  });

  test('submitted: changed (PATCH), while it waits for the auctioneer', () => {
    const list = before({ ...ALL_PENDING, [TERMS]: 'COMPLETED', [PROFILE]: 'SUBMITTED' });

    expect(entry(list, PROFILE).state).toBe('SUBMITTED');
    expect(entry(list, PROFILE).work).toEqual({ how: 'CHANGE' });
  });

  test('rejected: completed again (POST), with the auctioneer’s reason', () => {
    const rejected = checklistOf(
      auction(),
      record(
        { ...ALL_PENDING, [PROFILE]: 'REJECTED' },
        { [PROFILE]: { rejectionReason: 'Give your registration number' } },
      ),
      NOW,
    ).before;

    expect(entry(rejected, PROFILE).work).toEqual({ how: 'COMPLETE' });
    expect(entry(rejected, PROFILE).rejectionReason).toBe('Give your registration number');
  });

  test('a reason left on a step that was sent again is not shown any more', () => {
    const sentAgain = checklistOf(
      auction(),
      record(
        { ...ALL_PENDING, [PROFILE]: 'SUBMITTED' },
        { [PROFILE]: { rejectionReason: 'Give your registration number' } },
      ),
      NOW,
    ).before;

    expect(entry(sentAgain, PROFILE).rejectionReason).toBeNull();
  });

  test('skipped: can still be completed (POST)', () => {
    const list = before({ ...ALL_PENDING, [BANK]: 'SKIPPED' });

    expect(entry(list, BANK).work).toEqual({ how: 'COMPLETE' });
    expect(entry(list, BANK).canSkip).toBe(false);
  });

  test('completed: changed (PATCH) where the kind allows', () => {
    const list = before({ ...ALL_PENDING, [COMPANY]: 'COMPLETED', [BANK]: 'COMPLETED' });

    expect(entry(list, COMPANY).work).toEqual({ how: 'CHANGE' });
    expect(entry(list, BANK).work).toEqual({ how: 'CHANGE' });
  });

  test('accepted terms stay accepted', () => {
    const list = before({ ...ALL_PENDING, [TERMS]: 'COMPLETED' });

    expect(entry(list, TERMS).work).toEqual({ how: 'NONE', why: 'NOT_CHANGEABLE' });
  });

  test('a payment made online stays as it is; one made outside the platform can be corrected', () => {
    const done = {
      ...ALL_PENDING,
      [TERMS]: 'COMPLETED',
      [PROFILE]: 'COMPLETED',
      [DEPOSIT]: 'COMPLETED',
    } as Progress;
    const online = STEPS.map((one) =>
      one.id === DEPOSIT ? { ...one, mode: { ONLINE: 'Online' } } : one,
    );

    expect(entry(before(done, { workflow: online }), DEPOSIT).work).toEqual({
      how: 'NONE',
      why: 'NOT_CHANGEABLE',
    });
    expect(entry(before(done), DEPOSIT).work).toEqual({ how: 'CHANGE' });
  });
});

describe('a change that goes back to the auctioneer', () => {
  const offline = {
    workflow: STEPS.map((one) =>
      one.id === DEPOSIT ? { ...one, mode: { OFFLINE: 'Offline' } } : one,
    ),
  };
  const goesBack = (states: Progress, id: string, part = {}) =>
    entry(before(states, part), id).changeWaitsForAuctioneer;
  const DONE = { ...ALL_PENDING, [TERMS]: 'COMPLETED', [PROFILE]: 'COMPLETED' } as Progress;

  test('a completed form the auctioneer approves does', () => {
    expect(goesBack(DONE, PROFILE)).toBe(true);
  });

  test('while it still waits for them, a change changes nothing about that', () => {
    expect(goesBack({ ...DONE, [PROFILE]: 'SUBMITTED' }, PROFILE)).toBe(false);
  });

  test('a completed form nobody approves does not', () => {
    expect(goesBack({ ...DONE, [COMPANY]: 'COMPLETED' }, COMPANY)).toBe(false);
  });

  test('a completed payment made outside the platform does', () => {
    expect(goesBack({ ...DONE, [DEPOSIT]: 'COMPLETED' }, DEPOSIT, offline)).toBe(true);
  });

  test('a step that is still to do, or that cannot be changed, does not', () => {
    expect(goesBack(ALL_PENDING, PROFILE)).toBe(false);
    expect(goesBack(DONE, TERMS)).toBe(false);
    // Past its time the step is closed: there is no change to speak of.
    expect(entry(before(DONE, {}, Date.parse(at(5))), PROFILE).changeWaitsForAuctioneer).toBe(
      false,
    );
  });

  test('someone who only reads the steps has no change to make', () => {
    const read = checklistOf(auction(), null, NOW).before;

    expect(entry(read, PROFILE).changeWaitsForAuctioneer).toBe(false);
  });
});

describe('skipping', () => {
  test('only an optional step that is still to do can be skipped', () => {
    const list = before(ALL_PENDING);

    expect(list.filter((one) => one.canSkip).map((one) => one.step.id)).toEqual([COMPANY, BANK]);
  });

  test.each(['SUBMITTED', 'REJECTED', 'SKIPPED', 'COMPLETED'] as const)(
    'an optional step that is %s is not skipped',
    (state) => {
      expect(entry(before({ ...ALL_PENDING, [COMPANY]: state }), COMPANY).canSkip).toBe(false);
    },
  );

  test('a step with no "mandatory" said is optional', () => {
    const unsaid = STEPS.map((one) => (one.id === COMPANY ? { ...one, mandatory: null } : one));

    expect(entry(before(ALL_PENDING, { workflow: unsaid }), COMPANY).canSkip).toBe(true);
  });

  test('an optional payment that waits for other steps can be skipped all the same', () => {
    const optional = STEPS.map((one) => (one.id === DEPOSIT ? { ...one, mandatory: false } : one));
    const deposit = entry(before(ALL_PENDING, { workflow: optional }), DEPOSIT);

    expect(deposit.work).toEqual({ how: 'NONE', why: 'WAITS_FOR_EARLIER' });
    expect(deposit.canSkip).toBe(true);
  });
});

describe('until when', () => {
  test('a step with a deadline is due that long before the start', () => {
    expect(entry(before(ALL_PENDING), BANK).dueAt).toBe(at(1.5));
  });

  test('a step without one is due when the entry closes', () => {
    const lateEntry = before(ALL_PENDING, { entryClosesAt: at(3) });

    expect(entry(lateEntry, TERMS).dueAt).toBe(at(3));
  });

  test('where the view names no close of the entry, at the start', () => {
    expect(entry(before(ALL_PENDING, { entryClosesAt: null }), TERMS).dueAt).toBe(at(2));
  });

  test('past its deadline a step is closed, and cannot be skipped either', () => {
    const afterTheDeadline = Date.parse(at(1.5)) + 1;
    const list = before(ALL_PENDING, {}, afterTheDeadline);

    expect(entry(list, BANK).work).toEqual({ how: 'NONE', why: 'DEADLINE_PASSED' });
    expect(entry(list, BANK).canSkip).toBe(false);
    // The others have until the entry closes.
    expect(entry(list, TERMS).work).toEqual({ how: 'COMPLETE' });
  });

  test('at its deadline to the millisecond it is still open', () => {
    const list = before(ALL_PENDING, {}, Date.parse(at(1.5)));

    expect(entry(list, BANK).work).toEqual({ how: 'COMPLETE' });
  });

  test('a completed step past its deadline can no longer be changed', () => {
    const list = before({ ...ALL_PENDING, [BANK]: 'COMPLETED' }, {}, Date.parse(at(1.6)));

    expect(entry(list, BANK).work).toEqual({ how: 'NONE', why: 'DEADLINE_PASSED' });
  });

  test('once the auction can no longer be entered, every step before it is closed', () => {
    const live = {
      status: { type: { LIVE: 'Live' } },
      schedule: { startTime: at(-1), endTime: at(1) },
      entryClosesAt: at(-1),
    };
    const list = before({ ...ALL_PENDING, [COMPANY]: 'COMPLETED' }, live);

    for (const one of list) expect(one.work).toEqual({ how: 'NONE', why: 'PHASE_OVER' });
    expect(list.some((one) => one.canSkip)).toBe(false);
    // What the person did is still shown.
    expect(entry(list, COMPANY).state).toBe('COMPLETED');
  });

  test('a live auction that still takes entries keeps its steps open until the entry closes', () => {
    const lateEntry = {
      status: { type: { LIVE: 'Live' } },
      schedule: { startTime: at(-1), endTime: at(1) },
      entryClosesAt: at(1),
    };
    const noDeadlines = STEPS.map((one) => ({ ...one, deadline: undefined }));

    const list = before(ALL_PENDING, { ...lateEntry, workflow: noDeadlines });

    expect(entry(list, TERMS).work).toEqual({ how: 'COMPLETE' });
    expect(entry(list, TERMS).dueAt).toBe(at(1));
  });
});

describe('a payment waits for the mandatory steps before it', () => {
  const depositOf = (states: Progress) => entry(before({ ...ALL_PENDING, ...states }), DEPOSIT);
  const waitedFor = (states: Progress) => depositOf(states).waitsFor.map((one) => one.id);

  test('it names them in their order, and not the optional ones', () => {
    expect(depositOf({}).work).toEqual({ how: 'NONE', why: 'WAITS_FOR_EARLIER' });
    expect(waitedFor({})).toEqual([TERMS, PROFILE]);
  });

  test('a form that waits for the auctioneer’s approval still blocks; a rejected one too', () => {
    expect(waitedFor({ [TERMS]: 'COMPLETED', [PROFILE]: 'SUBMITTED' })).toEqual([PROFILE]);
    expect(waitedFor({ [TERMS]: 'COMPLETED', [PROFILE]: 'REJECTED' })).toEqual([PROFILE]);
  });

  test('once they are completed the payment is open', () => {
    const deposit = depositOf({ [TERMS]: 'COMPLETED', [PROFILE]: 'COMPLETED' });

    expect(deposit.work).toEqual({ how: 'COMPLETE' });
    expect(deposit.waitsFor).toEqual([]);
  });

  test('an earlier payment blocks only until it is paid or reported', () => {
    const SECOND = 'second';
    const twoPayments = [
      step(DEPOSIT, 'PRE_AUCTION_PAYMENT_STEP', 1, { mode: 'OFFLINE' }),
      step(SECOND, 'PRE_AUCTION_PAYMENT_STEP', 2, { mode: 'OFFLINE' }),
    ];
    const second = (first: OwnStepState) =>
      entry(
        checklistOf(
          auction({ workflow: twoPayments }),
          record({ [DEPOSIT]: first, [SECOND]: 'PENDING' }),
          NOW,
        ).before,
        SECOND,
      );

    expect(second('PENDING').waitsFor.map((one) => one.id)).toEqual([DEPOSIT]);
    expect(second('REJECTED').work).toEqual({ how: 'NONE', why: 'WAITS_FOR_EARLIER' });
    // Reported, and the auctioneer has still to confirm it: the next one is open already.
    expect(second('SUBMITTED').work).toEqual({ how: 'COMPLETE' });
    expect(second('COMPLETED').work).toEqual({ how: 'COMPLETE' });
  });

  test('a step that is no payment waits for nothing', () => {
    expect(entry(before(ALL_PENDING), BANK).waitsFor).toEqual([]);
    expect(entry(before(ALL_PENDING), PROFILE).work).toEqual({ how: 'COMPLETE' });
  });

  test('a payment that was reported or paid waits for nothing, whatever is before it', () => {
    expect(depositOf({ [DEPOSIT]: 'SUBMITTED' }).work).toEqual({ how: 'CHANGE' });
    expect(depositOf({ [DEPOSIT]: 'SUBMITTED' }).waitsFor).toEqual([]);
  });
});

describe('a step the auctioneer did for the person', () => {
  test('carries when, for as long as the auctioneer’s work is what stands', () => {
    const list = checklistOf(
      auction(),
      record(
        { ...ALL_PENDING, [TERMS]: 'COMPLETED', [PROFILE]: 'COMPLETED', [DEPOSIT]: 'COMPLETED' },
        { [DEPOSIT]: { doneOnBehalfAt: at(-1) } },
      ),
      NOW,
    ).before;

    expect(entry(list, DEPOSIT).doneOnBehalfAt).toBe(at(-1));
    expect(entry(list, DEPOSIT).work).toEqual({ how: 'CHANGE' });
    expect(entry(list, TERMS).doneOnBehalfAt).toBeNull();
  });

  test('a step skipped for them can still be completed', () => {
    const list = checklistOf(
      auction(),
      record({ ...ALL_PENDING, [BANK]: 'SKIPPED' }, { [BANK]: { doneOnBehalfAt: at(-1) } }),
      NOW,
    ).before;

    expect(entry(list, BANK).doneOnBehalfAt).toBe(at(-1));
    expect(entry(list, BANK).work).toEqual({ how: 'COMPLETE' });
  });
});

describe('the steps after the auction', () => {
  const awarded = (part: Record<string, unknown> = {}, missed = false) =>
    auction({
      status: { type: { AWARDED: 'Awarded' } },
      schedule: { startTime: at(-3), endTime: at(-2) },
      entryClosesAt: at(-3),
      mySettlements: [
        {
          awardId: 'award-1',
          steps: [
            {
              stepId: PRICE,
              dueAt: at(72),
              missed,
              progress: { stepId: PRICE, state: { PENDING: 'Pending' }, history: [] },
            },
          ],
        },
      ],
      ...part,
    });
  const DONE_BEFORE: Progress = {
    ...ALL_PENDING,
    [TERMS]: 'COMPLETED',
    [PROFILE]: 'COMPLETED',
    [DEPOSIT]: 'COMPLETED',
  };
  const winner = record({ ...DONE_BEFORE, [PRICE]: 'PENDING' });

  test('are the winner’s to do, due when the backend says', () => {
    const [price] = checklistOf(awarded(), winner, NOW).after;

    expect(price!.state).toBe('PENDING');
    expect(price!.work).toEqual({ how: 'COMPLETE' });
    expect(price!.dueAt).toBe(at(72));
  });

  test('are read from the winner’s settlement where the record does not carry them', () => {
    const [price] = checklistOf(awarded(), record(DONE_BEFORE), NOW).after;

    expect(price!.state).toBe('PENDING');
    expect(price!.work).toEqual({ how: 'COMPLETE' });
  });

  test('are not opened for anyone else who took part', () => {
    const other = awarded({ mySettlements: null });

    const [price] = checklistOf(other, record(DONE_BEFORE), NOW).after;

    expect(price!.state).toBeNull();
    expect(price!.work).toEqual({ how: 'NONE', why: 'NOT_OPENED' });
    expect(price!.dueAt).toBeNull();
  });

  test('before the award nobody has them to do', () => {
    const [price] = checklistOf(auction(), record(ALL_PENDING), NOW).after;

    expect(price!.work).toEqual({ how: 'NONE', why: 'NOT_OPENED' });
  });

  test('a step the backend calls missed is closed: the auctioneer decides', () => {
    const [price] = checklistOf(awarded({}, true), winner, NOW).after;

    expect(price!.work).toEqual({ how: 'NONE', why: 'MISSED' });
  });

  test('what is late is the backend’s to say: a due time that this clock has passed closes nothing', () => {
    const longAfter = Date.parse(at(100));

    const [price] = checklistOf(awarded(), winner, longAfter).after;

    expect(price!.work).toEqual({ how: 'COMPLETE' });
  });

  test('the steps before the auction are closed by then, with what was done still shown', () => {
    const { before: list } = checklistOf(awarded(), winner, NOW);

    expect(entry(list, DEPOSIT).state).toBe('COMPLETED');
    expect(entry(list, DEPOSIT).work).toEqual({ how: 'NONE', why: 'PHASE_OVER' });
  });

  test('once the auction is unfulfilled or has failed, nothing after it can be worked on', () => {
    const unfulfilled = awarded({ status: { type: { UNFULFILLED: 'Unfulfilled' } } });

    const [price] = checklistOf(unfulfilled, winner, NOW).after;

    expect(price!.work).toEqual({ how: 'NONE', why: 'PHASE_OVER' });
  });

  test('settled: a step the auctioneer confirmed stays as it is; another can be changed', () => {
    const FORM_AFTER = 'form-after';
    const settled = awarded({
      status: { type: { SETTLED: 'Settled' } },
      workflow: [
        ...STEPS,
        step(FORM_AFTER, 'FORM_STEP', 2, { phase: 'POST_AUCTION', mandatory: false }),
      ],
    });
    const done = record({ ...DONE_BEFORE, [PRICE]: 'COMPLETED', [FORM_AFTER]: 'COMPLETED' });

    const { after } = checklistOf(settled, done, NOW);

    expect(entry(after, PRICE).work).toEqual({ how: 'NONE', why: 'NOT_CHANGEABLE' });
    expect(entry(after, FORM_AFTER).work).toEqual({ how: 'CHANGE' });
  });
});

describe('once the auction is settled', () => {
  const settledWith = (profile: Record<string, unknown>) =>
    auction({
      status: { type: { SETTLED: 'Settled' } },
      workflow: [
        step(TERMS, 'TNC_FORM_STEP', 1, { phase: 'POST_AUCTION' }),
        step(PROFILE, 'PARTICIPATION_FORM_STEP', 2, { phase: 'POST_AUCTION', ...profile }),
      ],
    });
  const done = record({ [TERMS]: 'COMPLETED', [PROFILE]: 'COMPLETED' });
  const profileOf = (list: ChecklistStep[]) => entry(list, PROFILE).work;

  test('a form the auctioneer approved stays as it is', () => {
    const { after } = checklistOf(settledWith({ manualApproval: true }), done, NOW);

    expect(profileOf(after)).toEqual({ how: 'NONE', why: 'NOT_CHANGEABLE' });
  });

  test('a form nobody had to approve can still be changed', () => {
    const { after } = checklistOf(settledWith({ manualApproval: false }), done, NOW);

    expect(profileOf(after)).toEqual({ how: 'CHANGE' });
  });
});

describe('what is left before the person can make offers', () => {
  const left = (states: Progress) => stepsLeftOf(before({ ...ALL_PENDING, ...states }));

  test('counts the mandatory steps that are not completed', () => {
    expect(left({})).toEqual({ left: 3, waiting: 0, missed: 0 });
    expect(left({ [TERMS]: 'COMPLETED' })).toEqual({ left: 2, waiting: 0, missed: 0 });
  });

  test('an optional step never counts, done or not', () => {
    expect(left({ [COMPANY]: 'COMPLETED', [BANK]: 'SKIPPED' })).toEqual({
      left: 3,
      waiting: 0,
      missed: 0,
    });
  });

  test('a submitted step is still left, and counted as waiting for the auctioneer', () => {
    expect(left({ [TERMS]: 'COMPLETED', [PROFILE]: 'SUBMITTED' })).toEqual({
      left: 2,
      waiting: 1,
      missed: 0,
    });
  });

  test('a rejected and a skipped mandatory step are left', () => {
    expect(left({ [TERMS]: 'COMPLETED', [PROFILE]: 'REJECTED', [DEPOSIT]: 'COMPLETED' })).toEqual({
      left: 1,
      waiting: 0,
      missed: 0,
    });
  });

  test('nothing is left once every mandatory step is completed', () => {
    const done = left({ [TERMS]: 'COMPLETED', [PROFILE]: 'COMPLETED', [DEPOSIT]: 'COMPLETED' });

    expect(done).toEqual({ left: 0, waiting: 0, missed: 0 });
  });

  test('someone who only reads the steps has every mandatory one left', () => {
    expect(stepsLeftOf(checklistOf(auction(), null, NOW).before)).toEqual({
      left: 3,
      waiting: 0,
      missed: 0,
    });
  });

  test('a mandatory step past its deadline is missed: left, and not for the person to do any more', () => {
    const termsDueEarly = auction({
      workflow: [step(TERMS, 'TNC_FORM_STEP', 1, { deadline: 'PT30M' }), ...STEPS.slice(1)],
    });
    const afterItsDeadline = Date.parse(at(1.5)) + 1;
    const list = checklistOf(termsDueEarly, record(ALL_PENDING), afterItsDeadline).before;

    expect(stepsLeftOf(list)).toEqual({ left: 3, waiting: 0, missed: 1 });
  });

  test('a step sent in time that waits for the auctioneer past its deadline is not missed', () => {
    const profileDueEarly = auction({
      workflow: STEPS.map((one) => (one.id === PROFILE ? { ...one, deadline: 'PT30M' } : one)),
    });
    const sent = record({ ...ALL_PENDING, [PROFILE]: 'SUBMITTED' });
    const list = checklistOf(profileDueEarly, sent, Date.parse(at(1.5)) + 1).before;

    expect(stepsLeftOf(list)).toEqual({ left: 3, waiting: 1, missed: 0 });
  });
});

describe('where "Complete the steps" leads', () => {
  const next = (states: Progress, part: Record<string, unknown> = {}) =>
    nextToDo(checklistOf(auction(part), record({ ...ALL_PENDING, ...states }), NOW))?.step.id ??
    null;

  test('to the first mandatory step that can be completed', () => {
    expect(next({})).toBe(TERMS);
    expect(next({ [TERMS]: 'COMPLETED' })).toBe(PROFILE);
  });

  test('past a step that waits for the auctioneer, and past a payment that is locked', () => {
    // The deposit waits for the profile's approval: only optional steps are left to do.
    expect(next({ [TERMS]: 'COMPLETED', [PROFILE]: 'SUBMITTED' })).toBe(COMPANY);
  });

  test('to a rejected step again', () => {
    expect(next({ [TERMS]: 'COMPLETED', [PROFILE]: 'REJECTED' })).toBe(PROFILE);
  });

  test('to the payment once it is open', () => {
    expect(next({ [TERMS]: 'COMPLETED', [PROFILE]: 'COMPLETED' })).toBe(DEPOSIT);
  });

  test('to an optional step when no mandatory one is left to do', () => {
    const done = {
      [TERMS]: 'COMPLETED',
      [PROFILE]: 'COMPLETED',
      [DEPOSIT]: 'COMPLETED',
    } as Progress;

    expect(next(done)).toBe(COMPANY);
    expect(next({ ...done, [COMPANY]: 'COMPLETED', [BANK]: 'COMPLETED' })).toBeNull();
  });

  test('nowhere for someone who only reads the steps', () => {
    expect(nextToDo(checklistOf(auction(), null, NOW))).toBeNull();
  });
});

describe('a step of the checklist by its id', () => {
  const checklist = checklistOf(auction(), record(ALL_PENDING), NOW);

  test('a step before the auction and one after it are found', () => {
    expect(entryOf(checklist, DEPOSIT)?.step.id).toBe(DEPOSIT);
    expect(entryOf(checklist, PRICE)?.step.id).toBe(PRICE);
  });

  test('no id finds nothing, not even a step that has none', () => {
    const [first, ...rest] = STEPS;
    const withoutId = auction({ workflow: [{ ...first, id: null }, ...rest] });

    expect(entryOf(checklistOf(withoutId, null, NOW), null)).toBeNull();
  });

  test('no id, or one the auction does not have, finds nothing', () => {
    expect(entryOf(checklist, null)).toBeNull();
    expect(entryOf(checklist, 'gone')).toBeNull();
  });
});
