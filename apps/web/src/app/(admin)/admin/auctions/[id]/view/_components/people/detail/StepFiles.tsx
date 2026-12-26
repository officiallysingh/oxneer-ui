'use client';

import { filesOfParticipantStep } from '@oxneer/api';
import { Skeleton } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { FileList } from '@/components/common/files/FileList';
import { deviceTimeZone } from '@/lib/format';

import { participantQueries } from '../../../_hooks/participantQueries';
import { useStepFileRemoval } from '../../../_hooks/useStepFileRemoval';
import { fileNoteOf, submittedFileIdsOf, type StepDetail } from '../../../_lib/participant-detail';
import { PartProblemNote } from './PartProblemNote';

interface StepFilesProps {
  auctionId: string;
  participantId: string;
  step: StepDetail;
  /** The viewer may work on the step in the participant's place: an unused upload can be deleted. */
  canDelete: boolean;
}

/**
 * The files uploaded for a step, each with who uploaded it and when: the receipts of a payment,
 * the files of a form. One that no submission names says "not submitted", and who works on the
 * step in the participant's place can delete it.
 */
export function StepFiles({ auctionId, participantId, step, canDelete }: StepFilesProps) {
  const removal = useStepFileRemoval(auctionId, participantId, step.stepId);
  const files = useQuery(
    participantQueries.stepFiles(auctionId, participantId, step.stepId, step.updatedAt),
  );
  // Which files a form's answers name is read with the answers; the query is the answers' own.
  const answers = useQuery({
    ...participantQueries.formAnswers(auctionId, participantId, step.stepId, step.updatedAt),
    enabled: step.hasForm,
  });

  if (files.isError) {
    return (
      <PartProblemNote problem={files.error} what="files" onRetry={() => void files.refetch()} />
    );
  }
  if (!files.data) return <Skeleton className="h-12 w-full" />;

  const isPayment = !step.hasForm;
  // A form's files are shown with its answers already: without any, there is nothing to add.
  if (files.data.length === 0 && !isPayment) return null;

  const submittedIds = submittedFileIdsOf(step, answers.data?.values);
  const timeZone = deviceTimeZone();
  const place = filesOfParticipantStep(auctionId, participantId, step.stepId);
  return (
    <div data-slot="step-files">
      <h5 className="text-xs font-medium text-muted-foreground">
        {isPayment ? 'Receipts' : 'Files uploaded for this form'}
      </h5>
      {files.data.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">No receipt was uploaded.</p>
      ) : (
        <ul className="divide-y divide-border">
          {files.data.map((file) => (
            <li key={file.id} data-slot="step-file">
              <FileList
                files={[file]}
                place={place}
                // A file a submission names stays on the step's record: the backend keeps it.
                canDelete={() => canDelete && !submittedIds.includes(file.id ?? '')}
                onDelete={removal.remove}
                deletingId={removal.removingId}
              />
              {/* Under the row, not in it: the row keeps its facts on one line and would cut this. */}
              <p className="-mt-1.5 pb-2.5 pl-13 text-xs text-muted-foreground">
                {fileNoteOf(file, submittedIds, timeZone)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
