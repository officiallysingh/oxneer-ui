/** @jest-environment node */
import { ApiProblem, type Auction, type AuctionStatusName, type Step } from '@oxneer/api';

import {
  fieldProblemsOf,
  inviteRefusalOf,
  inviteWindowOf,
  invitationRequestOf,
  invitationsCloseAt,
  mobileProblemOf,
  searchPhrasesOf,
  type InviteForm,
} from '../invite';

const START = '2026-12-20T10:00:00Z';
const AT = (iso: string) => Date.parse(iso);

function auction(status: AuctionStatusName, entryClosesAt: string = START): Auction {
  return {
    id: 'a1',
    status: { type: { [status]: status } },
    schedule: { startTime: START },
    entryClosesAt,
  } as unknown as Auction;
}

function step(more: Partial<Record<'phase' | 'deadline', string>> & { mandatory?: boolean }): Step {
  const { phase = 'PRE_AUCTION', mandatory = true, deadline } = more;
  return {
    id: 's',
    name: 'Step',
    phase: { [phase]: phase },
    mandatory,
    deadline,
  } as unknown as Step;
}

describe('invitationsCloseAt', () => {
  it('is when the auction can no longer be entered, without a mandatory step due earlier', () => {
    expect(invitationsCloseAt(auction('PUBLISHED'), [step({})])).toBe(AT(START));
    expect(invitationsCloseAt(auction('PUBLISHED'), [])).toBe(AT(START));
  });

  it('is when the first mandatory step before the auction is due: the start less its deadline', () => {
    const steps = [step({ deadline: 'PT2H' }), step({ deadline: 'PT24H' }), step({})];

    expect(invitationsCloseAt(auction('PUBLISHED'), steps)).toBe(AT('2026-12-19T10:00:00Z'));
  });

  it('an optional step and a step after the auction do not count', () => {
    const steps = [
      step({ deadline: 'PT24H', mandatory: false }),
      step({ deadline: 'PT72H', phase: 'POST_AUCTION' }),
    ];

    expect(invitationsCloseAt(auction('PUBLISHED'), steps)).toBe(AT(START));
  });

  it('follows the entry where people can enter after the start', () => {
    const lateEntry = auction('LIVE', '2026-12-20T11:30:00Z');

    expect(invitationsCloseAt(lateEntry, [])).toBe(AT('2026-12-20T11:30:00Z'));
    // A mandatory step due before the start still closes the invitations first.
    expect(invitationsCloseAt(lateEntry, [step({ deadline: 'PT1H' })])).toBe(
      AT('2026-12-20T09:00:00Z'),
    );
  });

  it('is not known without the auction’s times', () => {
    expect(invitationsCloseAt({ id: 'a1' } as Auction, [])).toBeNull();
  });
});

describe('inviteWindowOf', () => {
  const before = AT('2026-12-19T09:00:00Z');

  it.each(['DRAFT', 'SCHEDULED', 'CLOSED', 'AWARDED', 'SETTLED', 'CANCELLED', 'FAILED'] as const)(
    'nobody is invited to an auction that is %s',
    (status) => {
      expect(inviteWindowOf(auction(status), [], before)).toEqual({ state: 'none' });
    },
  );

  it('is open on a published auction until invitations close', () => {
    expect(inviteWindowOf(auction('PUBLISHED'), [], before)).toEqual({
      state: 'open',
      until: AT(START),
      isExact: true,
    });
  });

  it('is closed once the first mandatory step is due, and says since when and why', () => {
    const steps = [step({ deadline: 'PT24H' })];
    const afterTheStepIsDue = AT('2026-12-19T10:00:01Z');

    expect(inviteWindowOf(auction('PUBLISHED'), steps, afterTheStepIsDue)).toEqual({
      state: 'closed',
      since: AT('2026-12-19T10:00:00Z'),
      why: 'step-due',
    });
  });

  it('is closed on a live auction whose entry closed at the start', () => {
    const live = inviteWindowOf(auction('LIVE'), [], AT('2026-12-20T10:05:00Z'));

    expect(live).toEqual({ state: 'closed', since: AT(START), why: 'entry-closed' });
  });

  it('stays open on a live auction that can still be entered, until its entry closes', () => {
    const lateEntry = auction('LIVE', '2026-12-20T11:30:00Z');

    expect(inviteWindowOf(lateEntry, [], AT('2026-12-20T10:05:00Z'))).toEqual({
      state: 'open',
      until: AT('2026-12-20T11:30:00Z'),
      isExact: true,
    });
    expect(inviteWindowOf(lateEntry, [], AT('2026-12-20T11:30:00Z')).state).toBe('closed');
  });

  it('without the steps the entry’s close is the latest it can be, not the exact time', () => {
    expect(inviteWindowOf(auction('PUBLISHED'), undefined, before)).toEqual({
      state: 'open',
      until: AT(START),
      isExact: false,
    });
  });
});

describe('what the form sends', () => {
  const EMPTY: InviteForm = { typed: '', picked: null, mobileNo: '' };
  const asha = { username: 'asha.rao', emailId: 'asha@example.com' } as InviteForm['picked'];

  it('the username of the user picked from the search, and never a mobile number for a user', () => {
    const form = { typed: 'ash', picked: asha, mobileNo: '9876500001' };

    expect(invitationRequestOf(form)).toEqual({ loginName: 'asha.rao' });
  });

  it('the email typed for someone the search did not find, with the mobile number given', () => {
    expect(invitationRequestOf({ ...EMPTY, typed: ' new.person@example.com ' })).toEqual({
      loginName: 'new.person@example.com',
    });
    expect(
      invitationRequestOf({ ...EMPTY, typed: 'new.person@example.com', mobileNo: ' 9876500001 ' }),
    ).toEqual({ loginName: 'new.person@example.com', mobileNo: '9876500001' });
  });

  it('nothing while neither a user is picked nor a whole email typed', () => {
    expect(invitationRequestOf(EMPTY)).toBeNull();
    expect(invitationRequestOf({ ...EMPTY, typed: 'asha' })).toBeNull();
    expect(invitationRequestOf({ ...EMPTY, typed: 'asha@example' })).toBeNull();
  });

  it('nothing while the mobile number is not one the backend takes', () => {
    const form = { ...EMPTY, typed: 'new.person@example.com', mobileNo: '12345' };

    expect(invitationRequestOf(form)).toBeNull();
    expect(mobileProblemOf('12345')).toBe('Enter a valid 10-digit Indian mobile number.');
    expect(mobileProblemOf('9876500001')).toBeNull();
    expect(mobileProblemOf('')).toBeNull();
  });
});

describe('searchPhrasesOf', () => {
  it('every word typed is a phrase, at most five', () => {
    expect(searchPhrasesOf('  asha  rao ')).toEqual(['asha', 'rao']);
    expect(searchPhrasesOf('a b c d e f')).toHaveLength(5);
  });

  it('nothing is searched for less than two characters', () => {
    expect(searchPhrasesOf('')).toEqual([]);
    expect(searchPhrasesOf(' a ')).toEqual([]);
  });
});

function problem(
  status: number,
  code: string,
  detail: string,
  violations: object[] = [],
): ApiProblem {
  return new ApiProblem({ status, code, title: '', detail, violations } as ConstructorParameters<
    typeof ApiProblem
  >[0]);
}

describe('inviteRefusalOf', () => {
  it('sent less than five minutes ago: the backend’s sentence, and the offer to send anyway', () => {
    const detail =
      'An invitation was sent to asha.rao recently. It can be sent again after 20 Dec, 2026 10:05AM IST';

    expect(inviteRefusalOf(problem(429, 'too-early-to-reinvite', detail), 'Asha Rao')).toEqual({
      kind: 'send-anyway',
      text: detail,
    });
  });

  it.each(['invite-too-late', 'auction-entry-closed', 'invite-auction-not-published'])(
    '%s: invitations no longer go out, in the backend’s sentence',
    (code) => {
      const refusal = inviteRefusalOf(problem(409, code, 'Invitations are sent only until …'), 'x');

      expect(refusal).toEqual({ kind: 'closed', text: 'Invitations are sent only until …' });
    },
  );

  it.each([
    ['user-not-found', 404, 'No user has this username. Search again, or type the person’s email.'],
    [
      'invitation-already-accepted',
      409,
      'Asha Rao has accepted the invitation already and takes part.',
    ],
    [
      'invitation-not-applicable',
      409,
      'Asha Rao joined this auction on their own and takes part: there is nothing to send.',
    ],
    [
      'participation-revoked',
      409,
      'The participation of Asha Rao was revoked. That is final: they can’t be invited again.',
    ],
  ])('%s is said in words of the screen (BF-30-03)', (code, status, text) => {
    expect(inviteRefusalOf(problem(status, code, 'Invitation not Applicable'), 'Asha Rao')).toEqual(
      { kind: 'said', text },
    );
  });

  it('anything else is left to its fields or to the backend’s sentence', () => {
    expect(
      inviteRefusalOf(problem(400, 'method-argument-not-valid-exception', 'x'), 'x'),
    ).toBeNull();
    expect(inviteRefusalOf(new Error('boom'), 'x')).toBeNull();
  });
});

describe('fieldProblemsOf', () => {
  it('puts a refused login name at the field for whom to invite, whatever the backend calls it (BF-30-02)', () => {
    const refused = problem(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [
        {
          field: 'loginNameUsernameOrEmailId',
          message: 'Give the username of a user, or the email address of the person to invite',
        },
      ],
    );

    expect(fieldProblemsOf(refused)).toEqual({
      whom: 'Give the username of a user, or the email address of the person to invite',
    });
  });

  it('says a refused mobile number in words, not as the pattern the backend sends (BF-30-01)', () => {
    const refused = problem(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [{ field: 'mobileNo', message: 'must match "^[6-9]\\d{9}$"' }],
    );

    expect(fieldProblemsOf(refused)).toEqual({
      mobileNo: 'Enter a valid 10-digit Indian mobile number.',
    });
  });

  it('has nothing for a problem without violations', () => {
    expect(fieldProblemsOf(problem(409, 'invite-too-late', 'x'))).toEqual({});
    expect(fieldProblemsOf(new Error('boom'))).toEqual({});
  });
});
