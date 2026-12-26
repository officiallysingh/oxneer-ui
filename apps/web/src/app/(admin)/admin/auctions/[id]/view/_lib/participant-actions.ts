/**
 * What the list offers to do to one participant, by who is looking, where their invitation
 * stands and how far the auction is: the table of actions of the participants (auctioneer.md,
 * "Cancel an invitation", "Revoke a participation", "Removing participants"; ui-status D.4, D.7),
 * and how a refused action is said.
 */
import { isApiProblem, nameOf, type ApiProblem, type Auction, type Participant } from '@oxneer/api';

import { statusNameOf } from '@/lib/auction/status';
import { P, type ActionState, type Viewer } from '@/lib/permissions';

import { displayNameOf, invitationStatusOf, takesPart } from './people';

export type ParticipantAction = 'sendAgain' | 'cancelInvitation' | 'revoke' | 'remove';

/** What the actions depend on beside the participant: the auction, and the time. */
export interface ActionMoment {
  auction: Auction;
  /** Whether invitations still go out (`inviteWindowOf`): a mandatory step may close them early. */
  invitationsGoOut: boolean;
  /** This device's clock. It decides what is offered; the backend decides what is done. */
  now: number;
}

// ── The table ────────────────────────────────────────────────────────────────

function millisOf(instant: string | null | undefined): number | null {
  return instant ? Date.parse(instant) : null;
}

/** Published, or live while people can still enter after the start. */
function canBeEntered(auction: Auction, now: number): boolean {
  const status = statusNameOf(auction.status);
  if (status === 'PUBLISHED') return true;
  if (status !== 'LIVE') return false;

  const entryClosesAt = millisOf(auction.entryClosesAt);
  return entryClosesAt !== null && now < entryClosesAt;
}

/** An invitation that waits for its answer and can still get one. */
function awaitsAnswer(participant: Participant, now: number): boolean {
  if (invitationStatusOf(participant) !== 'INVITED') return false;
  // The backend stores "expired" by an hourly job, and refuses from the expiry on.
  const expiresAt = millisOf(participant.invitation?.expiresAt);
  return expiresAt === null || now < expiresAt;
}

/**
 * How the person is invited again: a user by username, anyone else by the email the invitation
 * went to. Null for a record that names neither (a deleted user's).
 */
export function loginNameOf(participant: Participant): string | null {
  return participant.username || participant.emailId || null;
}

/**
 * Whether sending again applies: an invitation or a notice that was sent, and one that was
 * declined or cancelled (it then reads Invited again). An expired one is not sent again: by its
 * expiry inviting has closed for everyone. Who takes part or was revoked has nothing to be sent.
 */
function canBeSentAgain(participant: Participant): boolean {
  const status = invitationStatusOf(participant);
  const applies =
    status === 'INVITED' ||
    status === 'ANNOUNCED' ||
    status === 'DECLINED' ||
    status === 'CANCELLED';
  return applies && loginNameOf(participant) !== null;
}

const PAYMENT_STEPS = ['PRE_AUCTION_PAYMENT_STEP', 'POST_AUCTION_PAYMENT_STEP'];

/**
 * Whether money of the participant is on the auction's record: a payment paid or reported (also
 * one the auctioneer has not confirmed), or one kept beside its step (paid late, or twice). The
 * backend removes nobody of whom this holds (`StepProgress.holdsMoney`).
 */
export function holdsMoney(participant: Participant): boolean {
  return (participant.stepProgress ?? []).some((progress) => {
    if (!PAYMENT_STEPS.includes(nameOf(progress.stepType))) return false;
    const state = nameOf(progress.state);
    const isPaid = state === 'COMPLETED' || state === 'SUBMITTED';
    return isPaid || progress.latePayment != null || progress.duplicatePayment != null;
  });
}

const PAID = 'They paid or reported a payment, which stays on the auction’s record.';

function removal(participant: Participant): ActionState<ParticipantAction> {
  if (!holdsMoney(participant)) return { action: 'remove', enabled: true };

  const reason = takesPart(participant) ? `${PAID} Revoke their participation instead.` : PAID;
  return { action: 'remove', enabled: false, reason };
}

/**
 * The actions to show for a participant, in the order of the menu. An action the viewer lacks
 * the permission for, or that does not apply to this participant now, is not in the list; one
 * the viewer may do, but not to this participant, is there disabled with the reason.
 */
export function participantActions(
  participant: Participant,
  { auction, invitationsGoOut, now }: ActionMoment,
  viewer: Viewer,
): ActionState<ParticipantAction>[] {
  const isPublished = statusNameOf(auction.status) === 'PUBLISHED';
  const mayInvite = viewer.can(P.participants.invite);
  const actions: ActionState<ParticipantAction>[] = [];

  if (mayInvite && invitationsGoOut && canBeSentAgain(participant)) {
    actions.push({ action: 'sendAgain', enabled: true });
  }
  if (mayInvite && canBeEntered(auction, now) && awaitsAnswer(participant, now)) {
    actions.push({ action: 'cancelInvitation', enabled: true });
  }
  // From the start on the auction has their offers: nobody is taken out of it any more.
  if (viewer.can(P.participants.revoke) && isPublished && takesPart(participant)) {
    actions.push({ action: 'revoke', enabled: true });
  }
  if (viewer.can(P.participants.delete) && isPublished) actions.push(removal(participant));
  return actions;
}

const ACTION_PERMISSIONS = [P.participants.invite, P.participants.revoke, P.participants.delete];

/**
 * Whether any participant of the auction can have an action for this viewer: only while people
 * are invited and taken out (published, or live), and only with one of the three permissions.
 */
export function anyActionPossible(auction: Auction, viewer: Viewer): boolean {
  const status = statusNameOf(auction.status);
  const isOpenForActions = status === 'PUBLISHED' || status === 'LIVE';
  return isOpenForActions && viewer.canAny(ACTION_PERMISSIONS);
}

// ── What an action says ──────────────────────────────────────────────────────

/** "Send again" by what is sent: an invitation with a new code, a public auction's notice. */
export function sendAgainLabelOf(participant: Participant): string {
  const status = invitationStatusOf(participant);
  if (status === 'INVITED') return 'Send invitation again';
  if (status === 'ANNOUNCED') return 'Send notice again';
  return 'Invite again';
}

/** What is said once it was sent again. */
export function sentAgainTextOf(participant: Participant): string {
  const who = displayNameOf(participant);
  const status = invitationStatusOf(participant);
  if (status === 'INVITED') return `The invitation is sent to ${who} again, with a new code.`;
  if (status === 'ANNOUNCED') return `The notice is sent to ${who} again.`;
  return `${who} is invited again: a new code is in their email.`;
}

/** What goes with the record, for the confirmation of "Remove". */
export function removalWarningOf(participant: Participant): string {
  const status = invitationStatusOf(participant);
  if (status === 'REVOKED') {
    return 'Their record is deleted with the reason of the revoke and what they did on their steps. They can then join or be invited again.';
  }
  if (takesPart(participant)) {
    return 'Their record is deleted with what they did on their steps: the answers they gave and the files they uploaded. They can join or be invited again and start over.';
  }
  if (status === 'ANNOUNCED') {
    return 'The record of the notice is deleted. They can still join, and be told again.';
  }
  if (status === 'INVITED') {
    return 'Their invitation is deleted with the record, and the code in their email stops working. They can be invited again.';
  }
  return 'Their record is deleted with its invitation. They can be invited again while invitations go out.';
}

// ── Refusals ─────────────────────────────────────────────────────────────────

export type ActionRefusal =
  /** The reason of a revoke was refused: said at its field, the dialog stays. */
  | { kind: 'reason'; text: string }
  /** The participant or the auction is no longer as the list showed it: said, and read again. */
  | { kind: 'moved'; text: string };

/** The backend's sentence for these says what happened and when; it is shown as it is. */
const SAID_BY_THE_BACKEND = [
  'auction-entry-closed',
  'invitation-cancel-auction-not-published',
  'public-invitation-not-cancellable',
  'participation-revoke-auction-not-published',
  'participant-delete-auction-not-published',
  'participant-delete-payment-made',
];

/**
 * The backend's sentence for these names nobody or says too little ("Invitation already
 * Accepted", "Invitation not Applicable": BF-30-03), so each is worded here.
 */
const WORDED_HERE: Record<string, (who: string) => string> = {
  'invitation-already-accepted': (who) =>
    `${who} accepted the invitation meanwhile and takes part. To take them out, revoke their participation.`,
  'invitation-already-declined': (who) =>
    `${who} declined the invitation meanwhile: there is nothing to cancel.`,
  'invitation-expired': (who) =>
    `The invitation to ${who} has expired: there is nothing to cancel.`,
  'invitation-already-cancelled': (who) => `The invitation to ${who} was cancelled already.`,
  'invitation-not-applicable': (who) =>
    `${who} joined this auction on their own: there is no invitation to cancel.`,
  'participation-revoked': (who) =>
    `The participation of ${who} was revoked already. That is final.`,
  'participation-revoke-not-taking-part': (who) =>
    `${who} does not take part in this auction, so there is no participation to revoke.`,
  'participant-not-found': (who) => `${who} is no longer a participant of this auction.`,
};

function reasonRefusalOf(problem: ApiProblem): string | null {
  const atReason = problem.violations.find((violation) => violation.field === 'comments');
  return atReason?.message ?? null;
}

/**
 * How a refused cancel, revoke or remove is said, or null for what the app says itself (no
 * permission, signed out) and for a failure nobody expected.
 */
export function actionRefusalOf(error: unknown, who: string): ActionRefusal | null {
  if (!isApiProblem(error)) return null;

  const atReason = reasonRefusalOf(error);
  if (atReason) return { kind: 'reason', text: atReason };

  const worded = WORDED_HERE[error.code];
  if (worded) return { kind: 'moved', text: worded(who) };
  if (SAID_BY_THE_BACKEND.includes(error.code)) return { kind: 'moved', text: error.detail };
  return null;
}
