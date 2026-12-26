/**
 * Inviting people to an auction (auctioneer.md, "Invite"; ui-status D): until when invitations
 * go out, what the form sends, and how a refusal is said.
 */
import {
  isApiProblem,
  nameOf,
  type ApiProblem,
  type Auction,
  type InvitationRequest,
  type Step,
  type UserToInvite,
} from '@oxneer/api';

import { statusNameOf } from '@/lib/auction/status';
import { durationToSeconds } from '@/lib/format';
import { MOBILE_ERROR, MOBILE_PATTERN } from '@/lib/validation';

// ── Until when ───────────────────────────────────────────────────────────────

function millisOf(instant: string | null | undefined): number | null {
  return instant ? Date.parse(instant) : null;
}

/** When a mandatory step before the auction is due: its deadline before the start. */
function dueTimesOf(steps: readonly Step[], startsAt: number): number[] {
  return steps
    .filter((step) => nameOf(step.phase) === 'PRE_AUCTION' && step.mandatory === true)
    .flatMap((step) => (step.deadline ? [startsAt - durationToSeconds(step.deadline) * 1000] : []));
}

/**
 * Until when invitations go out: until the first mandatory step before the auction is due (who is
 * told later could not complete it in time), or, without one, as long as the auction can be
 * entered. The backend works it out the same way (`Workflow.getInvitationExpiresAt`), and it is
 * also when a private auction's invitation expires. Null without the auction's times.
 */
export function invitationsCloseAt(auction: Auction, steps: readonly Step[]): number | null {
  const startsAt = millisOf(auction.schedule?.startTime);
  const entryClosesAt = millisOf(auction.entryClosesAt) ?? startsAt;
  if (startsAt === null || entryClosesAt === null) return null;
  return Math.min(entryClosesAt, ...dueTimesOf(steps, startsAt));
}

export type InviteWindow =
  /** Not published yet, or ended: nobody is invited, and nothing is said about it. */
  | { state: 'none' }
  /**
   * Invitations go out until `until`. Not exact for a viewer who may not read the auction's
   * steps: a mandatory step may close them earlier, and then the backend says so.
   */
  | { state: 'open'; until: number | null; isExact: boolean }
  | { state: 'closed'; since: number; why: 'step-due' | 'entry-closed' };

/**
 * Whether people can be invited now. The clock is the device's, so this only decides what the
 * screen offers: the backend refuses an invitation that comes too late, in its own words.
 */
export function inviteWindowOf(
  auction: Auction,
  steps: readonly Step[] | undefined,
  now: number,
): InviteWindow {
  const status = statusNameOf(auction.status);
  if (status !== 'PUBLISHED' && status !== 'LIVE') return { state: 'none' };

  const closesAt = invitationsCloseAt(auction, steps ?? []);
  if (closesAt === null) return { state: 'open', until: null, isExact: false };
  if (now < closesAt) return { state: 'open', until: closesAt, isExact: steps !== undefined };

  const entryClosesAt = millisOf(auction.entryClosesAt) ?? closesAt;
  return {
    state: 'closed',
    since: closesAt,
    why: closesAt < entryClosesAt ? 'step-due' : 'entry-closed',
  };
}

// ── The form ─────────────────────────────────────────────────────────────────

export interface InviteForm {
  /** What is typed into the field for whom to invite: a search, or a whole email. */
  typed: string;
  /** The user picked from the search. */
  picked: UserToInvite | null;
  /** Only for someone without an account: a user's number is in their account. */
  mobileNo: string;
}

export const EMPTY_INVITE_FORM: InviteForm = { typed: '', picked: null, mobileNo: '' };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PHRASES = 5;
const MAX_PHRASE_LENGTH = 100;
const SEARCHED_FROM = 2;

/** The email typed, when what is typed is a whole one. */
export function emailTyped(form: InviteForm): string | null {
  const typed = form.typed.trim();
  return EMAIL_PATTERN.test(typed) ? typed : null;
}

/** Why the mobile number can't be sent, or null. None is fine: it is optional. */
export function mobileProblemOf(mobileNo: string): string | null {
  const given = mobileNo.trim();
  return given === '' || MOBILE_PATTERN.test(given) ? null : MOBILE_ERROR;
}

/**
 * What the form invites, or null while it names nobody. A picked user is invited by username; a
 * typed email is sent as it is and never looked up: the backend invites the user who has it, or
 * whoever registers with it later.
 */
export function invitationRequestOf(form: InviteForm): InvitationRequest | null {
  if (form.picked) return { loginName: form.picked.username };

  const email = emailTyped(form);
  if (!email || mobileProblemOf(form.mobileNo)) return null;
  const mobileNo = form.mobileNo.trim();
  return mobileNo ? { loginName: email, mobileNo } : { loginName: email };
}

/** What is typed as the phrases the search takes: every word, each to be found in a user. */
export function searchPhrasesOf(typed: string): string[] {
  if (typed.trim().length < SEARCHED_FROM) return [];
  return typed
    .trim()
    .split(/\s+/)
    .slice(0, MAX_PHRASES)
    .map((phrase) => phrase.slice(0, MAX_PHRASE_LENGTH));
}

// ── A refusal ────────────────────────────────────────────────────────────────

/**
 * The codes of a refused invitation this form acts on. The named problems of `@oxneer/api`
 * (`PROBLEM_CODES`) are track 00's list; until these are added there they are compared here.
 */
type InviteCode =
  | 'too-early-to-reinvite'
  | 'invite-too-late'
  | 'auction-entry-closed'
  | 'invite-auction-not-published'
  | 'user-not-found'
  | 'invitation-already-accepted'
  | 'invitation-not-applicable'
  | 'participation-revoked';

function isOneOf(problem: ApiProblem, ...codes: InviteCode[]): boolean {
  return codes.some((code) => code === problem.code);
}

export type InviteRefusal =
  /** Sent less than five minutes ago: not a failure, the form offers to send it anyway. */
  | { kind: 'send-anyway'; text: string }
  /** Invitations no longer go out, for anyone: the form has nothing more to send. */
  | { kind: 'closed'; text: string }
  /** This person can't be invited; another one can. */
  | { kind: 'said'; text: string };

/**
 * How a refused invitation is said, or null for one that belongs to a field or is unexpected.
 * The backend's sentence is used where it says what happened; four codes come with a sentence
 * that does not ("Invitation not Applicable", BF-30-03) and are worded here.
 */
export function inviteRefusalOf(error: unknown, who: string): InviteRefusal | null {
  if (!isApiProblem(error)) return null;

  if (isOneOf(error, 'too-early-to-reinvite')) return { kind: 'send-anyway', text: error.detail };
  if (isOneOf(error, 'invite-too-late', 'auction-entry-closed', 'invite-auction-not-published')) {
    return { kind: 'closed', text: error.detail };
  }
  if (isOneOf(error, 'user-not-found')) {
    return {
      kind: 'said',
      text: 'No user has this username. Search again, or type the person’s email.',
    };
  }
  if (isOneOf(error, 'invitation-already-accepted')) {
    return { kind: 'said', text: `${who} has accepted the invitation already and takes part.` };
  }
  if (isOneOf(error, 'invitation-not-applicable')) {
    return {
      kind: 'said',
      text: `${who} joined this auction on their own and takes part: there is nothing to send.`,
    };
  }
  if (isOneOf(error, 'participation-revoked')) {
    return {
      kind: 'said',
      text: `The participation of ${who} was revoked. That is final: they can’t be invited again.`,
    };
  }
  return null;
}

export type InviteFieldProblems = Partial<Record<'whom' | 'mobileNo', string>>;

/** The backend's names for the field that says whom to invite (BF-30-02). */
const WHOM_FIELDS = ['loginName', 'loginNameUsernameOrEmailId'];

/** The violations of a refused invitation, each at the form's field. */
export function fieldProblemsOf(error: unknown): InviteFieldProblems {
  if (!isApiProblem(error)) return {};

  const problems: InviteFieldProblems = {};
  for (const violation of error.violations) {
    if (violation.field && WHOM_FIELDS.includes(violation.field)) problems.whom = violation.message;
    // The backend's message is the pattern itself (BF-30-01).
    if (violation.field === 'mobileNo') problems.mobileNo = MOBILE_ERROR;
  }
  return problems;
}
