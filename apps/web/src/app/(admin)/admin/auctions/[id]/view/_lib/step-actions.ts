/**
 * What the detail offers to do to one step of a participant, by who is looking, where the step
 * stands and how far the auction is: the table of a step's actions (auctioneer.md, "Reviewing
 * and acting on participants' steps"; ui-status E.2), what each asks first, and how a refused
 * action is said.
 */
import {
  isApiProblem,
  nameOf,
  type ApiProblem,
  type Auction,
  type Participant,
  type StepStateName,
} from '@oxneer/api';

import { statusNameOf } from '@/lib/auction/status';
import { deviceTimeZone, formatDateTime } from '@/lib/format';
import { P, type ActionState, type Viewer } from '@/lib/permissions';

import type { StepDetail } from './participant-detail';
import { takesPart } from './people';
import { millisOf } from './instants';

export type StepAction =
  | 'confirm'
  | 'reject'
  /** Doing the step in the participant's place: a form, their account, a payment made outside. */
  | 'complete'
  | 'change'
  | 'skip'
  /** Online money the step holds without having taken it. */
  | 'acceptLate'
  | 'declineLate'
  /** Ending an awarded auction whose winner missed the step. */
  | 'declareDefault';

/** The two answers to a submission; the other actions are the auctioneer's own work on a step. */
export type ReviewAction = Extract<StepAction, 'confirm' | 'reject'>;

export function isReviewAction(action: StepAction): action is ReviewAction {
  return action === 'confirm' || action === 'reject';
}

/** What the actions depend on beside the step: the auction, and the time. */
export interface StepMoment {
  auction: Auction;
  /** This device's clock. It decides what is offered; the backend decides what is done. */
  now: number;
}

// ── The table ────────────────────────────────────────────────────────────────

function entryCloseOf(auction: Auction): number | null {
  return millisOf(auction.entryClosesAt) ?? millisOf(auction.schedule?.startTime);
}

/**
 * Whether the step's phase lasts, which the backend holds everyone to: a step before the auction
 * while the auction can be entered (published, whatever the time: an overdue start has not run
 * yet; or live until the entry closes), a winner's step while the award stands.
 */
function isInItsPhase(step: StepDetail, { auction, now }: StepMoment): boolean {
  const status = statusNameOf(auction.status);
  if (step.phase === 'POST_AUCTION') return status === 'AWARDED' || status === 'SETTLED';
  if (status === 'PUBLISHED') return true;
  if (status !== 'LIVE') return false;

  const closesAt = entryCloseOf(auction);
  return closesAt === null || now < closesAt;
}

/**
 * Why a submission is no longer answered, or null while it is. A review is held to the time as
 * well as to the phase: a step before the auction is answered only until the entry closes (the
 * start, or the later time chosen at publishing), also while the auction is still published.
 */
function whyNotReviewed(step: StepDetail, moment: StepMoment): string | null {
  if (step.phase === 'POST_AUCTION') {
    return isInItsPhase(step, moment)
      ? null
      : 'A winner’s step is confirmed or rejected only while the auction is awarded or settled.';
  }

  const { auction, now } = moment;
  const status = statusNameOf(auction.status);
  if (status !== 'PUBLISHED' && status !== 'LIVE') {
    return 'A step before the auction is confirmed or rejected only while the auction can be entered.';
  }

  const closesAt = entryCloseOf(auction);
  if (closesAt === null || now < closesAt) return null;

  const zone = auction.settings?.timeZone ?? deviceTimeZone();
  const closed = formatDateTime(new Date(closesAt).toISOString(), zone);
  return `Entry to this auction closed on ${closed}: a step before the auction is confirmed or rejected only until then.`;
}

type Offered = ActionState<StepAction>;

const TO_DO: readonly StepStateName[] = ['PENDING', 'REJECTED', 'SKIPPED'];
const GIVEN: readonly StepStateName[] = ['SUBMITTED', 'COMPLETED'];

/** Confirm and reject: for a submission, also after its time, then disabled with why. */
function reviewActionsOf(step: StepDetail, moment: StepMoment, viewer: Viewer): Offered[] {
  if (step.state !== 'SUBMITTED' || !viewer.can(P.participants.reviewSteps)) return [];

  const reason = whyNotReviewed(step, moment);
  if (reason) {
    return [
      { action: 'confirm', enabled: false, reason },
      { action: 'reject', enabled: false, reason },
    ];
  }
  return [
    { action: 'confirm', enabled: true },
    { action: 'reject', enabled: true },
  ];
}

/** Whether the step is one the viewer works on in the participant's place, and still can. */
function isOpenToTheAuctioneer(step: StepDetail, moment: StepMoment, viewer: Viewer): boolean {
  if (step.participantOnly || !viewer.can(P.participants.updateSteps)) return false;
  return isInItsPhase(step, moment);
}

/**
 * Whether the viewer may work on this step of this participant in their place at all: what
 * completing and changing it need, and also deleting a file uploaded for it.
 */
export function canActFor(
  step: StepDetail,
  participant: Participant,
  moment: StepMoment,
  viewer: Viewer,
): boolean {
  return takesPart(participant) && isOpenToTheAuctioneer(step, moment, viewer);
}

/**
 * Completing, changing and skipping in the participant's place: while the step's phase lasts,
 * never on a step that is the participant's own (the terms), and never a change of a step that
 * was paid online. A step's own deadline does not hold the auctioneer. Choosing someone's account
 * needs their accounts to be read, which the permission to update steps brings along.
 */
function actingActionsOf(step: StepDetail, moment: StepMoment, viewer: Viewer): Offered[] {
  if (!isOpenToTheAuctioneer(step, moment, viewer)) return [];

  const actions: Offered[] = [];
  if (TO_DO.includes(step.state)) actions.push({ action: 'complete', enabled: true });
  if (GIVEN.includes(step.state) && step.evidence?.type !== 'ONLINE_PAYMENT') {
    actions.push({ action: 'change', enabled: true });
  }
  const isStillOpen = step.state === 'PENDING' || step.state === 'REJECTED';
  if (step.mandatory === false && isStillOpen) actions.push({ action: 'skip', enabled: true });
  return actions;
}

/**
 * Money that came online and that the step holds: taken for a step that is still to do, or
 * declined, which makes it a refund due. Beside a completed step it is a refund due already, and
 * so it is once the step's phase is over.
 */
function lateMoneyActionsOf(step: StepDetail, moment: StepMoment, viewer: Viewer): Offered[] {
  const holdsMoney = step.latePayment !== null || step.duplicatePayment !== null;
  if (!holdsMoney || step.latePaymentDeclinedAt !== null) return [];
  if (step.state === 'COMPLETED' || !isInItsPhase(step, moment)) return [];
  if (!viewer.can(P.participants.reviewSteps)) return [];

  const actions: Offered[] = [];
  if (TO_DO.includes(step.state)) actions.push({ action: 'acceptLate', enabled: true });
  actions.push({ action: 'declineLate', enabled: true });
  return actions;
}

/** Ending the auction over a step the backend calls missed, for who decides its award. */
function defaultActionsOf(step: StepDetail, viewer: Viewer): Offered[] {
  if (!step.missed || !viewer.can(P.auctions.award)) return [];
  return [{ action: 'declareDefault', enabled: true }];
}

/**
 * The actions to show on a step, in their order. An action the viewer lacks the permission for,
 * or that does not apply to the step as it stands, is not in the list; one that applies but
 * can't be done is there disabled with the reason. Nothing is done to a step of someone who does
 * not take part.
 */
export function stepActions(
  step: StepDetail,
  participant: Participant,
  moment: StepMoment,
  viewer: Viewer,
): Offered[] {
  if (!takesPart(participant)) return [];
  return [
    ...reviewActionsOf(step, moment, viewer),
    ...lateMoneyActionsOf(step, moment, viewer),
    ...actingActionsOf(step, moment, viewer),
    ...defaultActionsOf(step, viewer),
  ];
}

// ── What an action asks first ────────────────────────────────────────────────

/** The question before a submission is confirmed: it then counts, and that is not taken back. */
export function confirmQuestionOf(
  step: StepDetail,
  who: string,
): { title: string; description: string } {
  const counts = 'The step then counts as completed.';
  const title = `Confirm “${step.name}” of ${who}?`;

  if (step.phase === 'POST_AUCTION') {
    return {
      title,
      description: `${counts} If it is the winner’s last mandatory step, the auction is settled.`,
    };
  }
  if (step.mandatory === false) return { title, description: counts };
  return {
    title,
    description: `${counts} With every mandatory step completed, ${who} may make offers.`,
  };
}

/**
 * What rejecting can end: a winner's mandatory step rejected after its deadline is missed, since
 * the winner can no longer submit it. Whether the deadline has passed is the backend's to say,
 * so the warning is given for every such step. Null where a rejection only sends the step back.
 */
export function rejectWarningOf(step: StepDetail, auction: Auction): string | null {
  if (step.phase !== 'POST_AUCTION' || step.mandatory === false) return null;

  const onMissed = auction.settings?.missedDeadlineAction;
  if (onMissed && nameOf(onMissed) === 'AWAIT_DECISION') {
    return 'If the deadline of this step has passed, the winner can’t submit it again: the auction stays awarded and waits for your decision.';
  }
  return 'If the deadline of this step has passed, the winner can’t submit it again, and the auction ends unfulfilled at once. That can’t be undone.';
}

// ── Refusals ─────────────────────────────────────────────────────────────────

export type StepRefusal =
  /** The reason of a rejection was refused: said at its field, the dialog stays. */
  | { kind: 'reason'; text: string }
  /** The step, the participant or the auction is no longer as the detail showed it. */
  | { kind: 'moved'; text: string };

/** The backend's sentence for these says what the step or the auction is now; shown as it is. */
const SAID_BY_THE_BACKEND = [
  'step-review-needs-submission',
  'step-participant-not-taking-part',
  'step-participant-not-registered',
  'step-auction-not-published',
  'step-review-after-start',
  'auction-entry-closed',
  'step-auction-not-awarded',
  'settlement-step-winner-only',
  // Acting for the participant: someone else did, changed or skipped the step meanwhile.
  'workflow-step-already-completed',
  'workflow-step-already-submitted',
  'workflow-step-not-completed',
  'workflow-step-already-skipped',
  'mandatory-step-not-skippable',
  'step-participant-only',
  'online-payment-not-changeable',
  'confirmed-step-change-after-settlement',
  // Money that came late.
  'step-has-no-late-payment',
  'late-payment-declined',
  'late-payment-already-due-back',
  // A missed deadline.
  'settlement-deadline-not-passed',
  'settlement-step-not-missed',
  'settlement-deadline-step-not-mandatory',
  'default-needs-settlement-step',
  'auction-already-unfulfilled',
  'auction-default-not-allowed',
];

/** The backend's sentence for these names nobody, so each is worded here. */
const WORDED_HERE: Record<string, (who: string) => string> = {
  'workflow-step-not-found': (who) => `This step is no longer one of ${who}’s steps.`,
  'participant-not-found': (who) => `${who} is no longer a participant of this auction.`,
  'participation-revoked': (who) =>
    `The participation of ${who} was revoked: nothing is worked on for them any more.`,
};

function reasonRefusalOf(problem: ApiProblem): string | null {
  const atReason = problem.violations.find((violation) => violation.field === 'reason');
  return atReason?.message ?? null;
}

/**
 * A refusal that says the step, the participant or the auction is no longer as the detail showed
 * it, in the words to show; null for any other failure.
 */
export function movedTextOf(problem: ApiProblem, who: string): string | null {
  const worded = WORDED_HERE[problem.code];
  if (worded) return worded(who);
  return SAID_BY_THE_BACKEND.includes(problem.code) ? problem.detail : null;
}

/**
 * How a refused confirm or reject is said, or null for what the app says itself (no permission,
 * signed out) and for a failure nobody expected.
 */
export function stepRefusalOf(error: unknown, who: string): StepRefusal | null {
  if (!isApiProblem(error)) return null;

  const atReason = reasonRefusalOf(error);
  if (atReason) return { kind: 'reason', text: atReason };

  const moved = movedTextOf(error, who);
  return moved === null ? null : { kind: 'moved', text: moved };
}
