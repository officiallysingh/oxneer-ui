import { ApiProblem, type OwnParticipant } from '@oxneer/api';

import {
  acceptRefusalOf,
  auctionPageWith,
  codeDigitsOf,
  declineProofOf,
  isInvitationCode,
  knownCodeOf,
  linkCodeIn,
} from '../invitation-answer';

const problem = (status: number, code: string) =>
  new ApiProblem({ status, code, title: 'Conflict', detail: 'The backend’s own sentence' });

function record(code: string | null, emailId: string | null = 'asha.rao@example.com') {
  return { id: 'p1', emailId, invitation: { code } } as unknown as OwnParticipant;
}

describe('the code of an invitation', () => {
  test('is six digits, and nothing else', () => {
    expect(isInvitationCode('482913')).toBe(true);
    expect(isInvitationCode('48291')).toBe(false);
    expect(isInvitationCode('4829134')).toBe(false);
    expect(isInvitationCode('48291a')).toBe(false);
    expect(isInvitationCode(' 482913')).toBe(false);
  });

  test('is the one of the person’s record before the one of the link: a link can be old', () => {
    expect(knownCodeOf(record('111111'), '222222')).toBe('111111');
  });

  test('is the one of the link where the record has none', () => {
    expect(knownCodeOf(record(null), '222222')).toBe('222222');
    expect(knownCodeOf(null, '222222')).toBe('222222');
  });

  test('is not known without either, and a link’s text that is no code is none', () => {
    expect(knownCodeOf(record(null), null)).toBeNull();
    expect(knownCodeOf(null, 'accept')).toBeNull();
    expect(knownCodeOf(null, '')).toBeNull();
  });
});

describe('the code an address carries', () => {
  test('is the value of "invitation" where that is six digits', () => {
    expect(linkCodeIn({ invitation: '482913' })).toBe('482913');
  });

  test.each([
    ['no such value', {}],
    ['an empty one', { invitation: '' }],
    ['words', { invitation: 'accept' }],
    ['more than a code', { invitation: '482913&next=1' }],
    ['the value given twice', { invitation: ['482913', '111111'] }],
  ])('is none for %s', (_what, query) => {
    expect(linkCodeIn(query)).toBeNull();
  });

  test('is carried to the auction page in its address, and nothing without one', () => {
    expect(auctionPageWith('a1', '482913')).toBe('/auctions/a1?invitation=482913');
    expect(auctionPageWith('a1', null)).toBe('/auctions/a1');
  });

  test('whatever is carried cannot add to the address', () => {
    expect(auctionPageWith('a1', 'a&b=1')).toBe('/auctions/a1?invitation=a%26b%3D1');
  });
});

describe('the digits of what was typed or pasted into the code field', () => {
  test.each([
    ['482913', '482913'],
    [' 482913', '482913'],
    ['482 913', '482913'],
    ['Code: 482913.', '482913'],
    ['4829137', '482913'],
    ['48a', '48'],
    ['', ''],
  ])('of "%s" are "%s"', (typed, digits) => {
    expect(codeDigitsOf(typed)).toBe(digits);
  });
});

describe('what a decline is proven with', () => {
  test('the invited address and the code of the record', () => {
    expect(declineProofOf(record('482913'))).toEqual({
      emailId: 'asha.rao@example.com',
      code: '482913',
    });
  });

  test('nothing where the record lacks one of them, or there is no record', () => {
    expect(declineProofOf(record(null))).toBeNull();
    expect(declineProofOf(record('482913', null))).toBeNull();
    expect(declineProofOf(null)).toBeNull();
  });
});

describe('a refused accept', () => {
  test('with a wrong code asks for the code of the latest email', () => {
    expect(acceptRefusalOf(problem(400, 'invitation-code-wrong'))).toEqual({
      kind: 'wrong-code',
      text: 'This code is not right. An invitation that was sent again has a new code: use the one of the latest email.',
    });
  });

  test.each([
    ['invitation-already-accepted', 'You accepted this invitation already.'],
    ['invitation-not-applicable', 'You already take part in this auction.'],
  ])('of someone who takes part already is news, not a failure (%s)', (code, text) => {
    expect(acceptRefusalOf(problem(409, code))).toEqual({ kind: 'news', text });
  });

  test.each([
    [
      'participant-not-found',
      404,
      'This invitation was sent to another email address. Sign in with the account it was sent to.',
    ],
    [
      'invitation-expired',
      409,
      'This invitation has expired, and invitations to this auction are no longer sent.',
    ],
    [
      'invitation-already-cancelled',
      409,
      'This invitation was cancelled. Ask the auctioneer to invite you again.',
    ],
    [
      'invalid-invitation-status-to-accept',
      409,
      'You declined this invitation. Ask the auctioneer to invite you again.',
    ],
    [
      'participation-revoked',
      409,
      'Your participation in this auction was revoked, so the invitation can’t be accepted.',
    ],
    ['auction-entry-closed', 409, 'This auction can no longer be entered: its entry has closed.'],
    [
      'invalid-auction-status-to-accept-invitation',
      409,
      'This auction can’t be entered now: it has ended, or it is not open yet.',
    ],
    [
      'public-invitation-not-acceptable',
      409,
      'This auction is open to everyone: use “Join auction”.',
    ],
  ])('with %s says its own sentence', (code, status, text) => {
    expect(acceptRefusalOf(problem(status, code))).toEqual({ kind: 'refusal', text });
  });

  test('with any other code has no words here: the backend’s sentence is said', () => {
    expect(acceptRefusalOf(problem(409, 'conflict'))).toBeNull();
    expect(acceptRefusalOf(problem(0, 'network-error'))).toBeNull();
    expect(acceptRefusalOf(new Error('no problem'))).toBeNull();
  });
});
