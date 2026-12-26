import type {
  Auction,
  AuctionStatusName,
  OwnInvitationStatus,
  OwnParticipant,
  OwnStepState,
  Step,
} from '@oxneer/api';

import {
  canBeEntered,
  endingOf,
  statedEndingOf,
  invitationStatusOf,
  isEligible,
  lateEntryUntil,
  viewerStateOf,
  type Viewer,
} from '../viewer-state';

const START = '2026-12-10T09:00:00+05:30';
const BEFORE_THE_START = Date.parse('2026-12-09T12:00:00+05:30');
const AFTER_THE_START = Date.parse('2026-12-10T09:20:00+05:30');
const LATE_ENTRY_CLOSES = '2026-12-10T09:30:00+05:30';

const VISITOR: Viewer = { isSignedIn: false, mayTakePart: false };
const PARTICIPANT: Viewer = { isSignedIn: true, mayTakePart: true };
const ADMINISTRATOR: Viewer = { isSignedIn: true, mayTakePart: false };

const TERMS = 'step-terms';
const DEPOSIT = 'step-deposit';
const SURVEY = 'step-survey';
const PRICE = 'step-price';

function step(id: string, phase: 'PRE_AUCTION' | 'POST_AUCTION', mandatory: boolean): Step {
  return { id, phase: { [phase]: phase }, mandatory, name: id } as unknown as Step;
}

/** Two mandatory steps and an optional one before the auction, one mandatory step after it. */
const WORKFLOW: Step[] = [
  step(TERMS, 'PRE_AUCTION', true),
  step(DEPOSIT, 'PRE_AUCTION', true),
  step(SURVEY, 'PRE_AUCTION', false),
  step(PRICE, 'POST_AUCTION', true),
];

interface AuctionParts {
  status?: AuctionStatusName;
  entryClosesAt?: string | null;
  workflow?: Step[];
  /** What the auction's own view says of the viewer's invitation. */
  invitation?: OwnInvitationStatus;
  acceptBy?: string;
  won?: boolean;
}

function auction({
  status = 'PUBLISHED',
  entryClosesAt = START,
  workflow = WORKFLOW,
  invitation,
  acceptBy,
  won,
}: AuctionParts = {}): Auction {
  return {
    id: 'auction-1',
    status: { type: { [status]: status }, changedAt: START },
    schedule: { startTime: START },
    entryClosesAt,
    workflow,
    myInvitation: invitation
      ? { status: { [invitation]: invitation }, expiresAt: acceptBy }
      : undefined,
    result: won === undefined ? undefined : { won },
  } as unknown as Auction;
}

function record(
  invitation: OwnInvitationStatus,
  steps: Record<string, OwnStepState> = {},
  comments: string | null = null,
): OwnParticipant {
  return {
    id: 'participant-1',
    invitation: { status: { [invitation]: invitation }, comments, statusChangedAt: START },
    stepProgress: Object.entries(steps).map(([stepId, state]) => ({
      stepId,
      state: { [state]: state },
      history: [],
    })),
  } as unknown as OwnParticipant;
}

const ALL_DONE = { [TERMS]: 'COMPLETED', [DEPOSIT]: 'COMPLETED' } as const;

describe('whether an auction can still be entered', () => {
  it.each<[AuctionStatusName, boolean]>([
    ['DRAFT', false],
    ['SCHEDULED', false],
    ['PUBLISHED', true],
    ['CLOSED', false],
    ['AWARDED', false],
    ['SETTLED', false],
    ['CANCELLED', false],
    ['FAILED', false],
    ['UNFULFILLED', false],
  ])('%s: %s, whatever the clock says', (status, expected) => {
    expect(canBeEntered(auction({ status }), BEFORE_THE_START)).toBe(expected);
    expect(canBeEntered(auction({ status }), AFTER_THE_START)).toBe(expected);
  });

  it('a published auction past its start still can: the status has not followed yet', () => {
    expect(canBeEntered(auction({ status: 'PUBLISHED' }), AFTER_THE_START)).toBe(true);
  });

  it('a live auction can until its entry closes, that instant included', () => {
    const live = auction({ status: 'LIVE', entryClosesAt: LATE_ENTRY_CLOSES });
    const closes = Date.parse(LATE_ENTRY_CLOSES);

    expect(canBeEntered(live, AFTER_THE_START)).toBe(true);
    expect(canBeEntered(live, closes)).toBe(true);
    expect(canBeEntered(live, closes + 1)).toBe(false);
  });

  it('a live auction whose entry closed at the start cannot', () => {
    expect(canBeEntered(auction({ status: 'LIVE' }), AFTER_THE_START)).toBe(false);
  });

  it('a live auction that names no entry close cannot', () => {
    expect(canBeEntered(auction({ status: 'LIVE', entryClosesAt: null }), 0)).toBe(false);
  });
});

describe('how the person stands to the auction', () => {
  it('is nothing without a record and without an invitation on the view', () => {
    expect(invitationStatusOf(auction(), null)).toBeNull();
  });

  it('is what the view says while the record is not there', () => {
    expect(invitationStatusOf(auction({ invitation: 'INVITED' }), null)).toBe('INVITED');
  });

  it('is what the record says where the two differ: the view leaves a revoke out', () => {
    expect(invitationStatusOf(auction(), record('REVOKED'))).toBe('REVOKED');
    expect(invitationStatusOf(auction({ invitation: 'NA' }), record('REVOKED'))).toBe('REVOKED');
  });
});

describe('whether the person may make offers', () => {
  it('yes with every mandatory step before the auction completed', () => {
    expect(isEligible(auction(), record('NA', ALL_DONE))).toBe(true);
    expect(isEligible(auction(), record('ACCEPTED', ALL_DONE))).toBe(true);
  });

  it('an optional step and a step after the auction do not count', () => {
    const steps = { ...ALL_DONE, [SURVEY]: 'PENDING', [PRICE]: 'PENDING' } as const;

    expect(isEligible(auction(), record('NA', steps))).toBe(true);
  });

  it('yes when the auction asks for no step', () => {
    expect(isEligible(auction({ workflow: [] }), record('NA'))).toBe(true);
  });

  it.each<OwnStepState>(['PENDING', 'SUBMITTED', 'REJECTED', 'SKIPPED'])(
    'no while a mandatory step is %s',
    (state) => {
      expect(isEligible(auction(), record('NA', { ...ALL_DONE, [DEPOSIT]: state }))).toBe(false);
    },
  );

  it('no while a mandatory step was not opened for them', () => {
    expect(isEligible(auction(), record('NA', { [TERMS]: 'COMPLETED' }))).toBe(false);
  });

  it.each<OwnInvitationStatus>([
    'INVITED',
    'ANNOUNCED',
    'DECLINED',
    'EXPIRED',
    'CANCELLED',
    'REVOKED',
  ])('no for someone whose invitation is %s, whatever their steps say', (invitation) => {
    expect(isEligible(auction(), record(invitation, ALL_DONE))).toBe(false);
  });

  it('no without a record', () => {
    expect(isEligible(auction({ workflow: [] }), null)).toBe(false);
  });
});

describe('the state of the person who looks at an auction', () => {
  const stateOf = (
    parts: AuctionParts,
    own: OwnParticipant | null,
    viewer: Viewer,
    now = BEFORE_THE_START,
  ) => viewerStateOf(auction(parts), own, viewer, now);

  describe('before the start', () => {
    it('a visitor can sign in to join', () => {
      expect(stateOf({}, null, VISITOR)).toEqual({ kind: 'VISITOR' });
    });

    it('someone signed in who has nothing to do with it can join', () => {
      expect(stateOf({}, null, PARTICIPANT)).toEqual({ kind: 'CAN_JOIN', announced: false });
    });

    it('someone told about it can join too: their record does not say that they take part', () => {
      const told = record('ANNOUNCED', { [TERMS]: 'PENDING', [DEPOSIT]: 'PENDING' });

      expect(stateOf({ invitation: 'ANNOUNCED' }, told, PARTICIPANT)).toEqual({
        kind: 'CAN_JOIN',
        announced: true,
      });
    });

    it('an account that may not take part is told so, not offered to join', () => {
      expect(stateOf({}, null, ADMINISTRATOR)).toEqual({ kind: 'CANNOT_TAKE_PART' });
    });

    it('someone invited has to accept: a record that only says "invited" is no registration', () => {
      const invited = record('INVITED', { [TERMS]: 'PENDING', [DEPOSIT]: 'PENDING' });
      const acceptBy = '2026-12-09T09:00:00+05:30';

      expect(stateOf({ invitation: 'INVITED', acceptBy }, invited, PARTICIPANT)).toEqual({
        kind: 'INVITED',
        acceptBy,
      });
    });

    it('someone invited whose steps all read completed still has to accept', () => {
      expect(stateOf({ invitation: 'INVITED' }, record('INVITED', ALL_DONE), PARTICIPANT)).toEqual({
        kind: 'INVITED',
        acceptBy: null,
      });
    });

    it.each<OwnInvitationStatus>(['NA', 'ACCEPTED'])(
      'someone who takes part (%s) with a step still open has steps to do',
      (invitation) => {
        const own = record(invitation, { [TERMS]: 'COMPLETED', [DEPOSIT]: 'PENDING' });

        expect(stateOf({ invitation }, own, PARTICIPANT)).toEqual({ kind: 'STEPS_OPEN' });
      },
    );

    it('a step that waits for the auctioneer keeps the steps open', () => {
      const own = record('NA', { ...ALL_DONE, [DEPOSIT]: 'SUBMITTED' });

      expect(stateOf({ invitation: 'NA' }, own, PARTICIPANT)).toEqual({ kind: 'STEPS_OPEN' });
    });

    it.each<OwnInvitationStatus>(['NA', 'ACCEPTED'])(
      'someone who takes part (%s) with every mandatory step completed is ready',
      (invitation) => {
        expect(stateOf({ invitation }, record(invitation, ALL_DONE), PARTICIPANT)).toEqual({
          kind: 'READY',
        });
      },
    );

    it('the clock does not start the auction: past the start a published auction is still entered', () => {
      expect(stateOf({}, null, PARTICIPANT, AFTER_THE_START)).toEqual({
        kind: 'CAN_JOIN',
        announced: false,
      });
      expect(stateOf({}, record('NA', ALL_DONE), PARTICIPANT, AFTER_THE_START)).toEqual({
        kind: 'READY',
      });
    });
  });

  describe('while it runs', () => {
    const live: AuctionParts = { status: 'LIVE' };
    const closed = { kind: 'ENTRY_CLOSED', closedAt: START, isSignedIn: true };

    it('someone who may make offers is in it', () => {
      expect(stateOf(live, record('NA', ALL_DONE), PARTICIPANT, AFTER_THE_START)).toEqual({
        kind: 'LIVE',
      });
    });

    it('everyone else watches once the entry has closed, and reads when it did', () => {
      const unfinished = record('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'PENDING' });

      // Someone who is not signed in may take part all the same: the panel offers the sign-in.
      expect(stateOf(live, null, VISITOR, AFTER_THE_START)).toEqual({
        ...closed,
        isSignedIn: false,
      });
      expect(stateOf(live, null, PARTICIPANT, AFTER_THE_START)).toEqual(closed);
      expect(stateOf(live, null, ADMINISTRATOR, AFTER_THE_START)).toEqual(closed);
      expect(stateOf(live, unfinished, PARTICIPANT, AFTER_THE_START)).toEqual(closed);
      expect(
        stateOf(
          { ...live, invitation: 'INVITED' },
          record('INVITED'),
          PARTICIPANT,
          AFTER_THE_START,
        ),
      ).toEqual(closed);
      expect(
        stateOf(
          { ...live, invitation: 'ANNOUNCED' },
          record('ANNOUNCED'),
          PARTICIPANT,
          AFTER_THE_START,
        ),
      ).toEqual(closed);
    });

    describe('where people still enter after the start', () => {
      const open: AuctionParts = { status: 'LIVE', entryClosesAt: LATE_ENTRY_CLOSES };

      it('a visitor can sign in to join, and someone signed in can join', () => {
        expect(stateOf(open, null, VISITOR, AFTER_THE_START)).toEqual({ kind: 'VISITOR' });
        expect(stateOf(open, null, PARTICIPANT, AFTER_THE_START)).toEqual({
          kind: 'CAN_JOIN',
          announced: false,
        });
      });

      it('someone invited can still accept', () => {
        expect(
          stateOf(
            { ...open, invitation: 'INVITED' },
            record('INVITED'),
            PARTICIPANT,
            AFTER_THE_START,
          ),
        ).toEqual({ kind: 'INVITED', acceptBy: null });
      });

      it('someone who joined does the steps while it runs, and is in it once they are done', () => {
        const unfinished = record('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'PENDING' });

        expect(stateOf(open, unfinished, PARTICIPANT, AFTER_THE_START)).toEqual({
          kind: 'STEPS_OPEN',
        });
        expect(stateOf(open, record('NA', ALL_DONE), PARTICIPANT, AFTER_THE_START)).toEqual({
          kind: 'LIVE',
        });
      });

      it('from the entry close on they watch like everyone else', () => {
        const afterTheClose = Date.parse(LATE_ENTRY_CLOSES) + 1;
        const unfinished = record('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'PENDING' });

        expect(stateOf(open, unfinished, PARTICIPANT, afterTheClose)).toEqual({
          kind: 'ENTRY_CLOSED',
          closedAt: LATE_ENTRY_CLOSES,
          isSignedIn: true,
        });
      });
    });
  });

  describe('an invitation or a participation that is over', () => {
    it('a revoked participation says so with the auctioneer’s reason, though the view names no invitation', () => {
      const revoked = record('REVOKED', ALL_DONE, 'The registration could not be verified');

      expect(stateOf({}, revoked, PARTICIPANT)).toEqual({
        kind: 'OUT',
        why: 'REVOKED',
        reason: 'The registration could not be verified',
      });
    });

    it('stays revoked while the auction runs, also where it can still be entered', () => {
      const revoked = record('REVOKED', ALL_DONE, 'Reason given');
      const out = { kind: 'OUT', why: 'REVOKED', reason: 'Reason given' };

      expect(stateOf({ status: 'LIVE' }, revoked, PARTICIPANT, AFTER_THE_START)).toEqual(out);
      expect(
        stateOf(
          { status: 'LIVE', entryClosesAt: LATE_ENTRY_CLOSES },
          revoked,
          PARTICIPANT,
          AFTER_THE_START,
        ),
      ).toEqual(out);
    });

    it.each<OwnInvitationStatus>(['DECLINED', 'EXPIRED', 'CANCELLED'])(
      'an invitation that is %s offers nothing',
      (invitation) => {
        expect(stateOf({}, record(invitation), PARTICIPANT)).toEqual({
          kind: 'OUT',
          why: invitation,
          reason: null,
        });
      },
    );
  });

  describe('after the close', () => {
    const took = record('NA', ALL_DONE);

    it('a closed auction waits for its result, for the one who leads too', () => {
      expect(stateOf({ status: 'CLOSED', invitation: 'NA' }, took, PARTICIPANT)).toEqual({
        kind: 'RESULT_AWAITED',
      });
    });

    it.each<AuctionStatusName>(['AWARDED', 'SETTLED'])(
      'an %s auction has ended as the winner for the one the result names so',
      (status) => {
        expect(stateOf({ status, won: true }, took, PARTICIPANT)).toEqual({
          kind: 'ENDED_AS_WINNER',
        });
        expect(stateOf({ status, won: false }, took, PARTICIPANT)).toEqual({ kind: 'ENDED' });
      },
    );

    it.each<AuctionStatusName>(['FAILED', 'CANCELLED', 'UNFULFILLED'])(
      'a %s auction has ended for everyone alike',
      (status) => {
        expect(stateOf({ status, won: false }, took, PARTICIPANT)).toEqual({ kind: 'ENDED' });
        expect(stateOf({ status }, took, PARTICIPANT)).toEqual({ kind: 'ENDED' });
      },
    );

    it('an ended auction is ended for someone revoked or only invited as well', () => {
      expect(stateOf({ status: 'CANCELLED' }, record('REVOKED'), PARTICIPANT)).toEqual({
        kind: 'ENDED',
      });
      expect(
        stateOf({ status: 'CANCELLED', invitation: 'INVITED' }, record('INVITED'), PARTICIPANT),
      ).toEqual({ kind: 'ENDED' });
    });
  });

  it.each<AuctionStatusName>(['DRAFT', 'SCHEDULED'])(
    'an auction that is %s is not published, whoever looks',
    (status) => {
      expect(stateOf({ status }, null, VISITOR)).toEqual({ kind: 'NOT_PUBLISHED' });
      expect(stateOf({ status }, record('NA', ALL_DONE), PARTICIPANT)).toEqual({
        kind: 'NOT_PUBLISHED',
      });
    },
  );
});

describe('until when a running auction can still be entered', () => {
  test('is the instant its entry closes, while that has not passed', () => {
    const live = auction({ status: 'LIVE', entryClosesAt: LATE_ENTRY_CLOSES });

    expect(lateEntryUntil(live, AFTER_THE_START)).toBe(LATE_ENTRY_CLOSES);
    expect(lateEntryUntil(live, Date.parse(LATE_ENTRY_CLOSES))).toBe(LATE_ENTRY_CLOSES);
  });

  test('is nothing once the entry has closed', () => {
    const live = auction({ status: 'LIVE', entryClosesAt: LATE_ENTRY_CLOSES });

    expect(lateEntryUntil(live, Date.parse(LATE_ENTRY_CLOSES) + 1)).toBeNull();
    expect(lateEntryUntil(auction({ status: 'LIVE' }), AFTER_THE_START)).toBeNull();
  });

  test('is nothing before the start: no time presses yet', () => {
    const published = auction({ status: 'PUBLISHED', entryClosesAt: LATE_ENTRY_CLOSES });

    expect(lateEntryUntil(published, BEFORE_THE_START)).toBeNull();
  });

  test('is nothing for an auction that names no such instant, or that is over', () => {
    expect(
      lateEntryUntil(auction({ status: 'LIVE', entryClosesAt: null }), AFTER_THE_START),
    ).toBeNull();
    expect(
      lateEntryUntil(
        auction({ status: 'CLOSED', entryClosesAt: LATE_ENTRY_CLOSES }),
        AFTER_THE_START,
      ),
    ).toBeNull();
  });
});

describe('how an invitation ended, for a page whose auction is not shown', () => {
  const expiring = (status: OwnInvitationStatus, expiresAt: string): OwnParticipant => {
    const invited = record(status);
    return { ...invited, invitation: { ...invited.invitation!, expiresAt } };
  };

  it('nothing ended without a record, and for someone who takes part or was only told', () => {
    expect(endingOf(null)).toBeNull();
    expect(endingOf(record('NA'))).toBeNull();
    expect(endingOf(record('ACCEPTED'))).toBeNull();
    expect(endingOf(record('ANNOUNCED'))).toBeNull();
  });

  it.each<OwnInvitationStatus>(['DECLINED', 'EXPIRED', 'CANCELLED'])(
    'an invitation that is %s says so, without a reason',
    (status) => {
      expect(endingOf(record(status, {}, 'Not interested this time'))).toEqual({
        why: status,
        reason: null,
      });
    },
  );

  it('a revoke carries the auctioneer’s reason', () => {
    expect(endingOf(record('REVOKED', {}, 'Reason given'))).toEqual({
      why: 'REVOKED',
      reason: 'Reason given',
    });
  });

  it('an invitation still called invited has expired: only then is its auction not shown', () => {
    const expired = { why: 'EXPIRED', reason: null };

    expect(endingOf(record('INVITED'))).toEqual(expired);
    // The backend's clock decides, not this device's: by the time written here it would still stand.
    expect(endingOf(expiring('INVITED', LATE_ENTRY_CLOSES))).toEqual(expired);
  });

  it('the record’s own word is the same without the page’s conclusion: "invited" says nothing', () => {
    expect(statedEndingOf(record('DECLINED'))).toEqual({ why: 'DECLINED', reason: null });
    expect(statedEndingOf(record('REVOKED', {}, 'Reason given'))).toEqual({
      why: 'REVOKED',
      reason: 'Reason given',
    });
    expect(statedEndingOf(record('INVITED'))).toBeNull();
    expect(statedEndingOf(record('ACCEPTED'))).toBeNull();
    expect(statedEndingOf(null)).toBeNull();
  });

  it('an accepted invitation is not called expired', () => {
    expect(endingOf(expiring('ACCEPTED', START))).toBeNull();
  });
});
