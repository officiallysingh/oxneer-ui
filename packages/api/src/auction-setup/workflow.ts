/**
 * One step of the auction's workflow, changed on its own once its screen is saved (setup.md,
 * "Workflow steps (`WorkflowApi`)"). A step has no version of its own: every write answers the
 * auction's next one. No call moves a step: the platform places each kind.
 *
 * The document of a terms step is uploaded first, to `workflowFilesOfAuction` (`files.ts`); the
 * step then names it in `tncBlobId`, and that save makes the file the step's own. A step saved
 * with another document, or with none, deletes the one it held, as deleting the step does.
 */
import type { Api } from '../client';
import type { operations } from '../generated/schema';
import { dataOf, written, type Written } from '../versioned';
import type { Evaluation } from './policies';

/** A step as it is sent, whatever its kind. Neither an `id` nor an `order` is read. */
export type WorkflowStepInput =
  operations['add-workflow-step']['requestBody']['content']['application/json'];

/**
 * Adds a step, also to a phase that has had no first save (which then counts as set). Takes no
 * `If-Match`; answers the step's id. A second terms, participation form or bank details step
 * answers 409 `workflow-step-already-exists`.
 */
export async function addStep(
  api: Api,
  auctionId: string,
  step: WorkflowStepInput,
): Promise<Written> {
  const answer = await api.POST('/api/v1/auctions/{id}/workflow', {
    params: { path: { id: auctionId } },
    body: step,
  });
  return written(answer);
}

/**
 * Replaces a step with what is sent; `ifMatch` is the auction's version. Its type and its phase
 * stay what they are (409 `step-update-type-mismatch`, `workflow-step-phase-not-updatable`). A
 * deadline left out is removed; a name or a description left out, or sent empty, is kept.
 */
export async function changeStep(
  api: Api,
  auctionId: string,
  stepId: string,
  step: WorkflowStepInput,
  ifMatch: string,
): Promise<Written> {
  const answer = await api.PUT('/api/v1/auctions/{id}/workflow/{stepId}', {
    params: { path: { id: auctionId, stepId }, header: { 'If-Match': ifMatch } },
    body: step,
  });
  return written(answer);
}

/** Deletes a step, and with a terms step its document. Takes no `If-Match`. */
export async function deleteStep(api: Api, auctionId: string, stepId: string): Promise<Written> {
  const answer = await api.DELETE('/api/v1/auctions/{id}/workflow/{stepId}', {
    params: { path: { id: auctionId, stepId } },
  });
  return written(answer);
}

/**
 * How the platform would describe a step that is not saved, in this auction: one evaluation, not
 * a list by name as a policy's preview answers. Nothing is saved, and a published auction answers
 * too.
 */
export async function previewStep(
  api: Api,
  auctionId: string,
  step: WorkflowStepInput,
): Promise<Evaluation> {
  const answer = await api.POST('/api/v1/auctions/{id}/workflow/preview', {
    params: { path: { id: auctionId } },
    body: step,
  });
  return dataOf(answer);
}
