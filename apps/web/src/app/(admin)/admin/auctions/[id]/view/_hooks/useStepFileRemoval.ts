'use client';

import { deleteFile, filesOfParticipantStep, type StoredFile } from '@oxneer/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import { participantQueries } from './participantQueries';

/**
 * Deletes a file uploaded for a participant's step that no submission names: an upload that was
 * never used. A submitted file the backend keeps (409 `step-file-delete-submitted`) and says so.
 * The step's files are read again either way.
 */
export function useStepFileRemoval(auctionId: string, participantId: string, stepId: string) {
  const queryClient = useQueryClient();
  const place = filesOfParticipantStep(auctionId, participantId, stepId);

  const removal = useMutation({
    mutationFn: (file: StoredFile) => deleteFile(api, place, file.id ?? ''),
    onError: (problem) => tellProblem(problem),
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: participantQueries.stepFilesOf(auctionId, participantId, stepId),
      }),
  });

  return {
    remove: (file: StoredFile) => removal.mutate(file),
    /** The id of the file whose delete is on its way. */
    removingId: removal.isPending ? (removal.variables?.id ?? null) : null,
  };
}
