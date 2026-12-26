/**
 * What a participant gave on a step, beyond the progress the participant's own record carries:
 * the answers of a form, the files uploaded for a step, and the refund account as the
 * participant's profile has it now.
 */
import type { Api } from '../client';
import type { FilePlace } from '../files';
import type { Schemas, operations } from '../types';
import { dataOf } from '../versioned';
import type { NameOf } from '../wire';
import type { ParticipantStepProgress } from './participants';

/** What a step's progress shows of what was given: by `type`. */
export type StepEvidence = NonNullable<ParticipantStepProgress['evidence']>;
/** One change of a step's progress: what happened, from and to which state, by whom. */
export type StepTransition = ParticipantStepProgress['history'][number];
export type StepActionName = NameOf<StepTransition['action']>;
export type StepTypeName = NameOf<ParticipantStepProgress['stepType']>;
/** Money that came online and that the step did not take: paid late, or twice. */
export type OnlinePayment = Schemas['OnlinePayment'];

/** The answers to a form step, with the form's type and the revision they were written with. */
export type StepFormAnswers =
  operations['get-participant-step-form']['responses'][200]['content']['application/json'];

/**
 * A participant's answers to the participation form or a custom form of a step; `values` is
 * empty before the first answer. The fields are read from the form's revision
 * (`getDefinitionRevision`).
 *
 * Refused by `code`: 409 `step-has-no-form`, 404 `workflow-step-not-found` (also a step not
 * opened for this participant), `participant-not-found`.
 */
export async function getStepFormAnswers(
  api: Api,
  auctionId: string,
  participantId: string,
  stepId: string,
): Promise<StepFormAnswers> {
  const answer = await api.GET(
    '/api/v1/auctions/{id}/participants/{participantId}/workflow/{stepId}/form',
    { params: { path: { id: auctionId, participantId, stepId } } },
  );
  return dataOf(answer);
}

/**
 * The files uploaded for one step of a participant, by them or by the auctioneer for them:
 * receipts of a payment, the files a form asks for. Only a payment step and a form step take
 * files (409 `step-has-no-files`). Uploading and deleting need
 * `auctions.participants.steps.update`; a file a submission names is never deleted.
 */
export function filesOfParticipantStep(
  auctionId: string,
  participantId: string,
  stepId: string,
): FilePlace {
  return {
    address: `/api/v1/auctions/${auctionId}/participants/${participantId}/workflow/${stepId}/blobs`,
  };
}

/** A bank account of a user as their profile has it now, with the address of its cheque. */
export type BankAccountOfUser = Schemas['BankDetailVM'];

/**
 * One bank account of a user. The participant's record holds a copy of the account as it was
 * given at the step; this is the profile's, which the participant may have changed or deleted
 * since (404 `bank-detail-not-found`). Needs `security.users.bank.details.read`.
 */
export async function getBankAccountOf(
  api: Api,
  username: string,
  bankDetailId: string,
): Promise<BankAccountOfUser> {
  const answer = await api.GET('/api/v1/users/{username}/bank-details/{id}', {
    params: { path: { username, id: bankDetailId } },
  });
  return dataOf(answer);
}
