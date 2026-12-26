'use client';

import { filesOfParticipantStep } from '@oxneer/api';
import { Skeleton } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { AttrValues } from '@/components/common/attributes/AttrValues';
import { definitionQueries } from '@/queries/definitions';

import { participantQueries } from '../../../_hooks/participantQueries';
import type { StepDetail } from '../../../_lib/participant-detail';
import { PartProblemNote } from './PartProblemNote';

interface StepFormAnswersProps {
  auctionId: string;
  participantId: string;
  step: StepDetail;
}

/**
 * What the participant answered on a step's form, shown by the form's own definitions at the
 * revision the answers were written with; a file is read from the step's files.
 */
export function StepFormAnswers({ auctionId, participantId, step }: StepFormAnswersProps) {
  const answers = useQuery(
    participantQueries.formAnswers(auctionId, participantId, step.stepId, step.updatedAt),
  );
  const form = answers.data;
  const definition = useQuery({
    ...definitionQueries.revision(form?.typeId ?? '', form?.revision ?? 0),
    enabled: form !== undefined,
  });

  if (answers.isError) {
    return (
      <PartProblemNote
        problem={answers.error}
        what="answers"
        onRetry={() => void answers.refetch()}
      />
    );
  }
  if (definition.isError) {
    return (
      <PartProblemNote
        problem={definition.error}
        what="form’s questions"
        onRetry={() => void definition.refetch()}
      />
    );
  }
  if (!form || !definition.data) return <Skeleton className="h-24 w-full" />;

  return (
    <div data-slot="step-form-answers">
      <AttrValues
        definitions={definition.data.properties ?? []}
        values={form.values ?? {}}
        filePlace={filesOfParticipantStep(auctionId, participantId, step.stepId)}
      />
    </div>
  );
}
