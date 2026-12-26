'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';

import { submittedFileIdsOf, type StepDetail } from '../_lib/participant-detail';
import { participantQueries } from './participantQueries';

/**
 * The files uploaded for a participant's step, and which of them the step's record keeps. Which
 * files a form's answers name is read with the answers (the query is the answers' own): until
 * they are read, `submittedIds` is null and nothing is called unused.
 */
export function useStepFiles(auctionId: string, participantId: string, step: StepDetail) {
  const files = useQuery(
    participantQueries.stepFiles(auctionId, participantId, step.stepId, step.updatedAt),
  );
  const answers = useQuery({
    ...participantQueries.formAnswers(auctionId, participantId, step.stepId, step.updatedAt),
    enabled: step.hasForm,
  });
  const formValues = answers.data ? (answers.data.values ?? {}) : undefined;

  return { files, submittedIds: submittedFileIdsOf(step, formValues) };
}

/**
 * Reads again the files a step's card lists. A file field of a dialog uploads and deletes at the
 * step through the shared file hooks, which know nothing of this list.
 */
export function useReadStepFilesAgain(auctionId: string, participantId: string, stepId: string) {
  const queryClient = useQueryClient();
  return () =>
    void queryClient.invalidateQueries({
      queryKey: participantQueries.stepFilesOf(auctionId, participantId, stepId),
    });
}
