/** @jest-environment node */
import {
  ApiProblem,
  type Auction,
  type AuctionStatusName,
  type InvitationStatusName,
  type Participant,
  type StepStateName,
} from '@oxneer/api';

import { P, viewerOf, type Permission } from '@/lib/permissions';

import {
  actionRefusalOf,
  anyActionPossible,
  holdsMoney,
  loginNameOf,
  participantActions,
  removalWarningOf,
  sendAgainLabelOf,
  type ActionMoment,
} from '../participant-actions';

const START = '2026-12-20T10:00:00Z';
const BEFORE_THE_START = Date.parse('2026-12-19T10:00:00Z');
const AFTER_THE_START = Date.parse('2026-12-20T10:30:00Z');

function viewerWith(permissions: readonly Permission[]) {
  return viewerOf({ username: 'viewer', permissions: [...permissions] } as Parameters<
    typeof viewerOf
  >[0]);
}

const EVERYTHING = viewerWith([
  P.participants.invite,
  P.participants.revoke,
  P.participants.delete,
]);

function auction(status: AuctionStatusName, entryClosesAt: string = START): Auction {
  return {
    id: 'a1',
    status: { type: { [status]: status } },
    schedule: { startTime: START },
    entryClosesAt,
  } as unknown as Auction;
}

function moment(
  status: AuctionStatusName = 'PUBLISHED',
  more: Partial<ActionMoment> = {},
): ActionMoment {
  return {
    auction: auction(status),
    invitationsGoOut: status === 'PUBLISHED',
    now: BEFORE_THE_START,
    ...more,
  };
}

type Progress = {
  type: string;
  state: StepStateName;
  latePayment?: object;
  duplicatePayment?: object;
};

function participant(
  invitation: InvitationStatusName,
  progress: Progress[] = [],
  more: Partial<Participant> = {},
): Participant {
  return {
    id: 'p1',
    name: 'Asha Rao',
    username: 'asha.rao',
    emailId: 'asha@example.com',
    existingUser: true,
    invitation: {
      status: { [invitation]: invitation },
      statusChangedAt: '2026-12-01T10:00:00Z',
      expiresAt: START,
    },
    stepProgress: progress.map(({ type, state, ...rest }, index) => ({
      stepId: `s${index}`,
      stepType: { [type]: type },
      state: { [state]: state },
      history: [],
      ...rest,
    })),
    ...more,
  } as unknown as Participant;
}

const namesOf = (states: ReturnType<typeof participantActions>) =>
  states.map((state) => state.action);

describe('participantActions', () => {
  it.each<[InvitationStatusName, string[]]>([
    ['INVITED', ['sendAgain', 'cancelInvitation', 'remove']],
    ['ANNOUNCED', ['sendAgain', 'remove']],
    ['ACCEPTED', ['revoke', 'remove']],
    ['NA', ['revoke', 'remove']],
    ['DECLINED', ['sendAgain', 'remove']],
    ['CANCELLED', ['sendAgain', 'remove']],
    ['EXPIRED', ['remove']],
    ['REVOKED', ['remove']],
  ])('offers for %s on a published auction: %j', (status, expected) => {
    expect(namesOf(participantActions(participant(status), moment(), EVERYTHING))).toEqual(
      expected,
    );
  });

  it('offers each action only with its own permission', () => {
    const invited = participant('INVITED');
    const takingPart = participant('ACCEPTED');

    expect(
      namesOf(participantActions(invited, moment(), viewerWith([P.participants.read]))),
    ).toEqual([]);
    expect(
      namesOf(participantActions(invited, moment(), viewerWith([P.participants.invite]))),
    ).toEqual(['sendAgain', 'cancelInvitation']);
    expect(
      namesOf(participantActions(takingPart, moment(), viewerWith([P.participants.revoke]))),
    ).toEqual(['revoke']);
    // Who may invite does not revoke: it is a permission of its own.
    expect(
      namesOf(participantActions(takingPart, moment(), viewerWith([P.participants.invite]))),
    ).toEqual([]);
    expect(
      namesOf(participantActions(takingPart, moment(), viewerWith([P.participants.delete]))),
    ).toEqual(['remove']);
  });

  it('revokes and removes only up to the start', () => {
    const live = moment('LIVE', { now: AFTER_THE_START });

    expect(namesOf(participantActions(participant('NA'), live, EVERYTHING))).toEqual([]);
    expect(namesOf(participantActions(participant('REVOKED'), live, EVERYTHING))).toEqual([]);
  });

  it('cancels an invitation on a live auction as long as it can still be entered', () => {
    const entryOpen: ActionMoment = {
      auction: auction('LIVE', '2026-12-20T11:30:00Z'),
      invitationsGoOut: true,
      now: AFTER_THE_START,
    };
    const invited = participant('INVITED', [], {
      invitation: {
        status: { INVITED: 'Invited' },
        statusChangedAt: START,
        expiresAt: '2026-12-20T11:30:00Z',
      },
    } as Partial<Participant>);

    expect(namesOf(participantActions(invited, entryOpen, EVERYTHING))).toEqual([
      'sendAgain',
      'cancelInvitation',
    ]);
    const entryClosed = {
      ...entryOpen,
      invitationsGoOut: false,
      now: Date.parse('2026-12-20T11:30:00Z'),
    };
    expect(namesOf(participantActions(invited, entryClosed, EVERYTHING))).toEqual([]);
  });

  it('cancels no invitation that is past its expiry, also before the backend has stored it as expired', () => {
    const pastExpiry = moment('PUBLISHED', { now: Date.parse(START) + 1, invitationsGoOut: false });

    expect(namesOf(participantActions(participant('INVITED'), pastExpiry, EVERYTHING))).toEqual([
      'remove',
    ]);
  });

  it('sends nothing again once invitations no longer go out, though the invitation can still be cancelled', () => {
    const closed = moment('PUBLISHED', { invitationsGoOut: false });

    expect(namesOf(participantActions(participant('INVITED'), closed, EVERYTHING))).toEqual([
      'cancelInvitation',
      'remove',
    ]);
    expect(namesOf(participantActions(participant('DECLINED'), closed, EVERYTHING))).toEqual([
      'remove',
    ]);
  });

  it('sends nothing again to someone the list names neither a username nor an email of', () => {
    const nobody = participant('CANCELLED', [], { username: null, emailId: null });

    expect(namesOf(participantActions(nobody, moment(), EVERYTHING))).toEqual(['remove']);
  });

  it('offers nothing on an auction that is over', () => {
    for (const status of ['CANCELLED', 'CLOSED', 'SETTLED', 'FAILED'] as const) {
      expect(participantActions(participant('ACCEPTED'), moment(status), EVERYTHING)).toEqual([]);
      expect(participantActions(participant('INVITED'), moment(status), EVERYTHING)).toEqual([]);
    }
  });

  it('shows "Remove" disabled with the reason for someone who paid or reported a payment', () => {
    const reported = participant('NA', [{ type: 'PRE_AUCTION_PAYMENT_STEP', state: 'SUBMITTED' }]);
    const revokedAfterPaying = participant('REVOKED', [
      { type: 'PRE_AUCTION_PAYMENT_STEP', state: 'COMPLETED' },
    ]);

    expect(participantActions(reported, moment(), EVERYTHING)).toEqual([
      { action: 'revoke', enabled: true },
      {
        action: 'remove',
        enabled: false,
        reason:
          'They paid or reported a payment, which stays on the auction’s record. Revoke their participation instead.',
      },
    ]);
    expect(participantActions(revokedAfterPaying, moment(), EVERYTHING)).toEqual([
      {
        action: 'remove',
        enabled: false,
        reason: 'They paid or reported a payment, which stays on the auction’s record.',
      },
    ]);
  });
});

describe('anyActionPossible', () => {
  it('is true while people are invited and taken out, for who holds one of the three permissions', () => {
    expect(anyActionPossible(auction('PUBLISHED'), viewerWith([P.participants.delete]))).toBe(true);
    expect(anyActionPossible(auction('LIVE'), viewerWith([P.participants.invite]))).toBe(true);
  });

  it('is false for a reader, and on an auction not published yet or over', () => {
    expect(anyActionPossible(auction('PUBLISHED'), viewerWith([P.participants.read]))).toBe(false);
    for (const status of ['DRAFT', 'SCHEDULED', 'CLOSED', 'CANCELLED', 'SETTLED'] as const) {
      expect(anyActionPossible(auction(status), EVERYTHING)).toBe(false);
    }
  });
});

describe('holdsMoney', () => {
  it('is true for a payment paid, reported, or kept beside the step', () => {
    expect(
      holdsMoney(participant('NA', [{ type: 'PRE_AUCTION_PAYMENT_STEP', state: 'SUBMITTED' }])),
    ).toBe(true);
    expect(
      holdsMoney(participant('NA', [{ type: 'POST_AUCTION_PAYMENT_STEP', state: 'COMPLETED' }])),
    ).toBe(true);
    expect(
      holdsMoney(
        participant('NA', [
          { type: 'PRE_AUCTION_PAYMENT_STEP', state: 'PENDING', latePayment: {} },
        ]),
      ),
    ).toBe(true);
    expect(
      holdsMoney(
        participant('NA', [
          { type: 'PRE_AUCTION_PAYMENT_STEP', state: 'REJECTED', duplicatePayment: {} },
        ]),
      ),
    ).toBe(true);
  });

  it('is false for a payment still to make, one that was rejected, and a step that is no payment', () => {
    expect(
      holdsMoney(participant('NA', [{ type: 'PRE_AUCTION_PAYMENT_STEP', state: 'PENDING' }])),
    ).toBe(false);
    expect(
      holdsMoney(participant('NA', [{ type: 'PRE_AUCTION_PAYMENT_STEP', state: 'REJECTED' }])),
    ).toBe(false);
    expect(holdsMoney(participant('NA', [{ type: 'TNC_FORM_STEP', state: 'COMPLETED' }]))).toBe(
      false,
    );
    expect(holdsMoney(participant('INVITED'))).toBe(false);
  });
});

describe('what an action says', () => {
  it('names sending again by what is sent', () => {
    expect(sendAgainLabelOf(participant('INVITED'))).toBe('Send invitation again');
    expect(sendAgainLabelOf(participant('ANNOUNCED'))).toBe('Send notice again');
    expect(sendAgainLabelOf(participant('CANCELLED'))).toBe('Invite again');
    expect(sendAgainLabelOf(participant('DECLINED'))).toBe('Invite again');
  });

  it('invites a user by username and anyone else by their email', () => {
    expect(loginNameOf(participant('INVITED'))).toBe('asha.rao');
    expect(loginNameOf(participant('INVITED', [], { username: null }))).toBe('asha@example.com');
    expect(loginNameOf(participant('INVITED', [], { username: null, emailId: null }))).toBeNull();
  });

  it('says what goes with a removed participant', () => {
    expect(removalWarningOf(participant('INVITED'))).toBe(
      'Their invitation is deleted with the record, and the code in their email stops working. They can be invited again.',
    );
    expect(removalWarningOf(participant('ANNOUNCED'))).toBe(
      'The record of the notice is deleted. They can still join, and be told again.',
    );
    expect(
      removalWarningOf(participant('NA', [{ type: 'TNC_FORM_STEP', state: 'COMPLETED' }])),
    ).toBe(
      'Their record is deleted with what they did on their steps: the answers they gave and the files they uploaded. They can join or be invited again and start over.',
    );
    expect(removalWarningOf(participant('REVOKED'))).toBe(
      'Their record is deleted with the reason of the revoke and what they did on their steps. They can then join or be invited again.',
    );
  });
});

function refusal(status: number, code: string, detail: string, field?: string): ApiProblem {
  return new ApiProblem({
    status,
    code,
    title: 'Refused',
    detail,
    violations: field ? [{ field, message: detail }] : [],
  });
}

describe('actionRefusalOf', () => {
  it('puts a refused reason at its field', () => {
    const tooShort = refusal(
      400,
      'method-argument-not-valid-exception',
      'The reason for revoking a participation is 5 to 255 characters long',
      'comments',
    );

    expect(actionRefusalOf(tooShort, 'Asha Rao')).toEqual({
      kind: 'reason',
      text: 'The reason for revoking a participation is 5 to 255 characters long',
    });
  });

  it.each([
    [
      'invitation-already-accepted',
      'Asha Rao accepted the invitation meanwhile and takes part. To take them out, revoke their participation.',
    ],
    [
      'invitation-already-declined',
      'Asha Rao declined the invitation meanwhile: there is nothing to cancel.',
    ],
    ['invitation-expired', 'The invitation to Asha Rao has expired: there is nothing to cancel.'],
    ['invitation-already-cancelled', 'The invitation to Asha Rao was cancelled already.'],
    [
      'invitation-not-applicable',
      'Asha Rao joined this auction on their own: there is no invitation to cancel.',
    ],
    ['participation-revoked', 'The participation of Asha Rao was revoked already. That is final.'],
    [
      'participation-revoke-not-taking-part',
      'Asha Rao does not take part in this auction, so there is no participation to revoke.',
    ],
    ['participant-not-found', 'Asha Rao is no longer a participant of this auction.'],
  ])('words what the backend says too briefly: %s', (code, text) => {
    expect(actionRefusalOf(refusal(409, code, 'Invitation already Accepted'), 'Asha Rao')).toEqual({
      kind: 'moved',
      text,
    });
  });

  it.each([
    [
      'auction-entry-closed',
      'This Auction can no longer be entered: its entry closed at 11 Nov, 2026 11:30AM IST',
    ],
    [
      'invitation-cancel-auction-not-published',
      'An invitation can be cancelled only while the auction can be entered, currently it is Closed',
    ],
    [
      'public-invitation-not-cancellable',
      'A public auction’s invitation is only a notice, with nothing to cancel: anyone may join the auction',
    ],
    [
      'participation-revoke-auction-not-published',
      'A participation can be revoked only while the Auction is Published, currently it is Live',
    ],
    [
      'participant-delete-auction-not-published',
      'Participants can be removed only from Published Auctions, currently it is Live',
    ],
    [
      'participant-delete-payment-made',
      'A participant who has paid or reported a payment can’t be removed: the payment would leave the auction’s record',
    ],
  ])('says the backend’s own sentence where it tells what happened: %s', (code, detail) => {
    expect(actionRefusalOf(refusal(409, code, detail), 'Asha Rao')).toEqual({
      kind: 'moved',
      text: detail,
    });
  });

  it('leaves what it does not know to the app: a refused permission, a failure, no problem at all', () => {
    expect(
      actionRefusalOf(refusal(403, 'authorization-denied-exception', 'Access Denied'), 'A'),
    ).toBeNull();
    expect(actionRefusalOf(refusal(500, 'internal-server-error', 'Failed'), 'A')).toBeNull();
    expect(actionRefusalOf(new Error('offline'), 'A')).toBeNull();
  });
});
