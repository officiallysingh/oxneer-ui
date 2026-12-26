/**
 * What an auctioneer does to a step in the participant's place: completing it, changing what was
 * given, skipping an optional one, taking or declining money that came late, and ending an
 * awarded auction whose winner missed a step (auctioneer.md, "Reviewing and acting on
 * participants' steps"; payments.md, "The auctioneer records a payment made outside the
 * platform").
 */
import type { Api } from '../client';
import type { Schemas } from '../types';

/**
 * What is given on a step, by the step's kind: the answers of a form, the participant's bank
 * account, or a payment made outside the platform. The same body the participant sends for
 * their own step; `id` is the step's.
 */
export type StepEntry =
  | Schemas['ParticipantDetailsStepRQ']
  | Schemas['FormStepRQ']
  | Schemas['BankDetailStepRQ']
  | Schemas['PrePaymentStepRQ']
  | Schemas['PostPaymentStepRQ'];

/**
 * Completes a step for a participant who takes part. The step is `COMPLETED` at once, also a
 * kind that otherwise waits for confirmation, and is marked as done in their place
 * (`doneOnBehalfAt`); the participant is emailed. A payment is recorded on every payment step,
 * also one that is paid online. Not held to the step's deadline, but to its phase.
 *
 * Refused by `code`: 400 with `violations` (a form's answer at its property, `reference`,
 * `paidAt`, `answers`); 403 `step-participant-only` (the terms); 404 `blob-not-found` (a receipt
 * not uploaded for this step), `bank-detail-not-found` (not the participant's account); 409
 * `payment-awaits-earlier-steps`, `workflow-step-already-completed`,
 * `workflow-step-already-submitted` (change it instead), and outside the step's phase or for
 * someone who does not take part as `confirmStep`.
 */
export async function completeStepFor(
  api: Api,
  auctionId: string,
  participantId: string,
  entry: StepEntry,
): Promise<void> {
  await api.POST('/api/v1/auctions/{id}/participants/{participantId}/workflow', {
    params: { path: { id: auctionId, participantId } },
    body: entry,
  });
}

/**
 * Changes what was given on a step that is submitted or completed; a submitted one becomes
 * `COMPLETED`. The participant is emailed and the step marked as done in their place.
 *
 * Refused like `completeStepFor`, and with 409 `workflow-step-not-completed` (nothing to change
 * yet), `online-payment-not-changeable` (a step paid online) and
 * `confirmed-step-change-after-settlement`.
 */
export async function changeStepFor(
  api: Api,
  auctionId: string,
  participantId: string,
  entry: StepEntry,
): Promise<void> {
  await api.PATCH('/api/v1/auctions/{id}/participants/{participantId}/workflow', {
    params: { path: { id: auctionId, participantId } },
    body: entry,
  });
}

/**
 * Skips an optional step for a participant. It can still be completed later, by the participant
 * too until its deadline. Refused by `code`: 409 `mandatory-step-not-skippable`,
 * `workflow-step-already-skipped`; 403 `step-participant-only`.
 */
export async function skipStepFor(
  api: Api,
  auctionId: string,
  participantId: string,
  stepId: string,
): Promise<void> {
  await api.POST('/api/v1/auctions/{id}/participants/{participantId}/workflow/{stepId}/skip', {
    params: { path: { id: auctionId, participantId, stepId } },
  });
}

/**
 * Takes the online money a step holds as paid late (`latePayment`), which completes the step.
 * Refused by `code`: 409 `step-has-no-late-payment`, `late-payment-declined`,
 * `payment-awaits-earlier-steps`, and outside the step's phase as `confirmStep`.
 */
export async function acceptLatePayment(
  api: Api,
  auctionId: string,
  participantId: string,
  stepId: string,
): Promise<void> {
  await api.POST(
    '/api/v1/auctions/{id}/participants/{participantId}/workflow/{stepId}/accept-late-payment',
    { params: { path: { id: auctionId, participantId, stepId } } },
  );
}

/**
 * Declines the late or duplicate online money a step holds: it is a refund due in full at once,
 * and the step stays as it is. Final. Refused by `code`: 409 `step-has-no-late-payment`,
 * `late-payment-declined`, `late-payment-already-due-back`.
 */
export async function declineLatePayment(
  api: Api,
  auctionId: string,
  participantId: string,
  stepId: string,
): Promise<void> {
  await api.POST(
    '/api/v1/auctions/{id}/participants/{participantId}/workflow/{stepId}/decline-late-payment',
    { params: { path: { id: auctionId, participantId, stepId } } },
  );
}

/**
 * Ends an awarded auction whose winner missed this mandatory step: the auction is `UNFULFILLED`,
 * the award `DEFAULTED`, the stock released and the winner emailed. Final. Needs
 * `auctions.basic.update.status.award`.
 *
 * Refused by `code`, each a 409 whose `detail` names the step or the status:
 * `settlement-deadline-not-passed`, `settlement-step-not-missed`,
 * `settlement-deadline-step-not-mandatory`, `default-needs-settlement-step`,
 * `auction-already-unfulfilled`, `auction-default-not-allowed`.
 */
export async function declareDefault(
  api: Api,
  auctionId: string,
  participantId: string,
  stepId: string,
): Promise<void> {
  await api.POST(
    '/api/v1/auctions/{id}/participants/{participantId}/workflow/{stepId}/declare-default',
    { params: { path: { id: auctionId, participantId, stepId } } },
  );
}
