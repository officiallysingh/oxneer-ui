/**
 * The caller works on their own steps in an auction: the steps before it, which let them in, and
 * for the winner those after it. Only for someone who takes part (joined, or accepted the
 * invitation), while the step's phase is open and before the step's deadline.
 *
 * Each call answers nothing to show: the new state is in the caller's record, which is read again
 * (`getOwnParticipant`).
 */
import type { Api } from '../client';
import type { operations } from '../generated/schema';
import { dataOf } from '../versioned';

/**
 * A step as the participant sends it, by its kind: the terms are accepted with nothing but the
 * step's id, a form carries its `answers`, the bank details step a `bankDetailId`, a payment made
 * outside the platform its `reference`, `paidAt` and receipts.
 */
export type OwnStepRequest =
  operations['self-complete-participant-workflow']['requestBody']['content']['application/json'];

function ownStepsOf(auctionId: string) {
  return { params: { path: { id: auctionId } } };
}

/**
 * Completes a step: the first time, again after a rejection, and after a skip. A participation
 * form the auctioneer approves and a payment made outside the platform are then `SUBMITTED`,
 * everything else is `COMPLETED`.
 *
 * Refused with `workflow-step-already-completed` and `workflow-step-already-submitted` (409: such
 * a step is changed), `payment-awaits-earlier-steps` (409), `workflow-step-deadline-passed` (409),
 * and for a form's answers `validation-exception` (400) with one violation for each broken field.
 */
export async function completeOwnStep(
  api: Api,
  auctionId: string,
  step: OwnStepRequest,
): Promise<void> {
  dataOf(
    await api.POST('/api/v1/auctions/{id}/participants/me/workflow', {
      ...ownStepsOf(auctionId),
      body: step,
    }),
  );
}

/**
 * Changes a step that is submitted or completed. Refused with `workflow-step-not-completed` (409)
 * for a step that is pending, rejected or skipped (such a step is completed), and with
 * `tnc-acceptance-not-changeable` (409) for the terms, whatever their state.
 */
export async function changeOwnStep(
  api: Api,
  auctionId: string,
  step: OwnStepRequest,
): Promise<void> {
  dataOf(
    await api.PATCH('/api/v1/auctions/{id}/participants/me/workflow', {
      ...ownStepsOf(auctionId),
      body: step,
    }),
  );
}

/**
 * Skips an optional step that is still to do. Refused with `mandatory-step-not-skippable`,
 * `workflow-step-already-skipped` and `workflow-step-already-completed` (all 409).
 */
export async function skipOwnStep(api: Api, auctionId: string, stepId: string): Promise<void> {
  dataOf(
    await api.POST('/api/v1/auctions/{id}/participants/me/workflow/{stepId}/skip', {
      params: { path: { id: auctionId, stepId } },
    }),
  );
}
