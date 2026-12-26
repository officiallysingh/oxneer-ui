/**
 * The caller works on their own steps in an auction: the steps before it, which let them in, and
 * for the winner those after it. Only for someone who takes part (joined, or accepted the
 * invitation), while the step's phase is open and before the step's deadline.
 *
 * Each call answers nothing to show: the new state is in the caller's record, which is read again
 * (`getOwnParticipant`).
 */
import type { Api } from '../client';
import type { FilePlace } from '../files';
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

/**
 * The caller's answers to one of their form steps so far, with the form they belong to: read the
 * fields with `getDefinitionRevision(api, typeId, revision)`, which needs no sign-in. `values` is
 * empty before the first answer, and holds what the auctioneer entered when they filled the form
 * in the caller's place.
 */
export type OwnStepForm =
  operations['get-self-participant-step-form']['responses'][200]['content']['application/json'];

/**
 * Only for someone with a record in the auction (`participant-not-found`, 404, otherwise) and
 * only for a participation form or a custom form (`step-has-no-form`, 409).
 */
export async function getOwnStepForm(
  api: Api,
  auctionId: string,
  stepId: string,
): Promise<OwnStepForm> {
  return dataOf(
    await api.GET('/api/v1/auctions/{id}/participants/me/workflow/{stepId}/form', {
      params: { path: { id: auctionId, stepId } },
    }),
  );
}

/**
 * The files the caller gives with one of their steps: what a form's `FILE` field asks for, the
 * receipts of a payment made outside the platform. A file is uploaded here first and counts once
 * the step is sent with its id; a step takes only files uploaded for it. The place lists, reads
 * and downloads them, and deletes an upload no submission of the step names
 * (`step-file-delete-submitted`, 409, otherwise). Only a form step and a payment step keep files
 * (`step-has-no-files`, 409).
 */
export function filesOfOwnStep(auctionId: string, stepId: string): FilePlace {
  return { address: `/api/v1/auctions/${auctionId}/participants/me/workflow/${stepId}/blobs` };
}

/**
 * What a payment step asks the caller to pay now. `amount` is the sum to pay: before the auction
 * the step's amount, after it the winner's instalment less the deposits counted towards the
 * price. `evaluation.details` holds, by each head's name, its amount and refund terms as texts,
 * and beside them `deadline`, `deadlineDescription` and, after the award, `credited` and
 * `payable` (BF-40-09). `payOffline`: the payment is made outside the platform and reported;
 * `payableLate`: the deadline has passed and paying still works.
 */
export type OwnPaymentDue =
  operations['get-self-participant-workflow-step-payment-due']['responses'][200]['content']['application/json'];

/**
 * Reads it; nothing changes, and it is answered after the deadline too. Only for a step opened
 * for the caller: `participant-not-found` (404) without a record in the auction,
 * `workflow-step-not-found` (404) for a step after the auction before the caller is awarded,
 * `step-has-no-payment` (409) for a step of another kind.
 */
export async function getOwnPaymentDue(
  api: Api,
  auctionId: string,
  stepId: string,
): Promise<OwnPaymentDue> {
  return dataOf(
    await api.GET('/api/v1/auctions/{id}/participants/me/workflow/{stepId}/payment', {
      params: { path: { id: auctionId, stepId } },
    }),
  );
}
