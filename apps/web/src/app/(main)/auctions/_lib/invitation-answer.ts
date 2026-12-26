/**
 * What an invited person answers their invitation with, and what the backend says to an accept
 * (participant.md, "Accepting a private invitation"). Its refusals are told apart by their
 * `code` and said in the page's own words.
 */
import { isApiProblem, type OwnParticipant } from '@oxneer/api';

const INVITATION_CODE = /^\d{6}$/;

/** The query parameter of the auction page that carries the code of an invitation email. */
export const INVITATION_CODE_PARAM = 'invitation';

const CODE_LENGTH = 6;

/**
 * What a code field holds of what was typed or pasted into it: the digits, and no more of them
 * than a code has. A code copied from the email often comes with a space or a word around it.
 */
export function codeDigitsOf(typed: string): string {
  return typed.replace(/\D/g, '').slice(0, CODE_LENGTH);
}

/**
 * The code an address of the auction page carries, or null: nothing but six digits, given once,
 * counts as the code of an invitation link.
 */
export function linkCodeIn(query: Record<string, string | string[] | undefined>): string | null {
  const value = query[INVITATION_CODE_PARAM];
  return typeof value === 'string' && isInvitationCode(value) ? value : null;
}

/** The auction page, with the code of the invitation link where the person came by one. */
export function auctionPageWith(auctionId: string, linkCode: string | null): string {
  const page = `/auctions/${auctionId}`;
  return linkCode ? `${page}?${INVITATION_CODE_PARAM}=${encodeURIComponent(linkCode)}` : page;
}

/** The code of an invitation email: six digits. */
export function isInvitationCode(text: string): boolean {
  return INVITATION_CODE.test(text);
}

/**
 * The code the page can accept with, without the person typing it. The person's own record
 * carries the code of the invitation that stands, so it comes first: the link of an email that
 * was sent before the invitation was sent again holds a code that no longer works.
 */
export function knownCodeOf(record: OwnParticipant | null, linkCode: string | null): string | null {
  const ofRecord = record?.invitation?.code;
  if (ofRecord) return ofRecord;
  return linkCode !== null && isInvitationCode(linkCode) ? linkCode : null;
}

/** What a decline says of whose invitation it is: the invited address and the code. */
export interface DeclineProof {
  emailId: string;
  code: string;
}

/** What the person's record gives a decline, or null where it lacks the address or the code. */
export function declineProofOf(record: OwnParticipant | null): DeclineProof | null {
  const emailId = record?.emailId;
  const code = record?.invitation?.code;
  return emailId && code ? { emailId, code } : null;
}

export interface AcceptRefusal {
  /**
   * `wrong-code`: the person types the code of the latest email.
   * `news`: nothing went wrong, the person takes part already.
   * `refusal`: the invitation can't be accepted.
   */
  kind: 'wrong-code' | 'news' | 'refusal';
  text: string;
}

const ENTRY_CLOSED = 'This auction can no longer be entered: its entry has closed.';

// Shared change 4 of the track file: these codes are not among the package's named ones yet.
const REFUSALS = new Map<string, AcceptRefusal>([
  [
    'invitation-code-wrong',
    {
      kind: 'wrong-code',
      text: 'This code is not right. An invitation that was sent again has a new code: use the one of the latest email.',
    },
  ],
  ['invitation-already-accepted', { kind: 'news', text: 'You accepted this invitation already.' }],
  ['invitation-not-applicable', { kind: 'news', text: 'You already take part in this auction.' }],
  [
    'participant-not-found',
    {
      kind: 'refusal',
      text: 'This invitation was sent to another email address. Sign in with the account it was sent to.',
    },
  ],
  [
    'invitation-expired',
    {
      kind: 'refusal',
      text: 'This invitation has expired, and invitations to this auction are no longer sent.',
    },
  ],
  [
    'invitation-already-cancelled',
    {
      kind: 'refusal',
      text: 'This invitation was cancelled. Ask the auctioneer to invite you again.',
    },
  ],
  [
    'invalid-invitation-status-to-accept',
    {
      kind: 'refusal',
      text: 'You declined this invitation. Ask the auctioneer to invite you again.',
    },
  ],
  [
    'participation-revoked',
    {
      kind: 'refusal',
      text: 'Your participation in this auction was revoked, so the invitation can’t be accepted.',
    },
  ],
  ['auction-entry-closed', { kind: 'refusal', text: ENTRY_CLOSED }],
  [
    'invalid-auction-status-to-accept-invitation',
    {
      kind: 'refusal',
      text: 'This auction can’t be entered now: it has ended, or it is not open yet.',
    },
  ],
  [
    'public-invitation-not-acceptable',
    { kind: 'refusal', text: 'This auction is open to everyone: use “Join auction”.' },
  ],
]);

/** The refusal of an accept the page has words for; null for any other problem. */
export function acceptRefusalOf(problem: unknown): AcceptRefusal | null {
  if (!isApiProblem(problem)) return null;
  return REFUSALS.get(problem.code) ?? null;
}
