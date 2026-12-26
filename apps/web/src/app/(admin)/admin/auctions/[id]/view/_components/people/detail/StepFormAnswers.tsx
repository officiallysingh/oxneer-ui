'use client';

import { filesOfParticipantStep } from '@oxneer/api';
import { Skeleton } from '@oxneer/ui';

import { AttrValues } from '@/components/common/attributes/AttrValues';

import { useStepForm } from '../../../_hooks/useStepForm';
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
  const { form, definitions, failedAnswers, failedDefinition } = useStepForm(
    auctionId,
    participantId,
    step,
  );

  if (failedAnswers) {
    return (
      <PartProblemNote
        problem={failedAnswers.error}
        what="answers"
        onRetry={() => void failedAnswers.refetch()}
      />
    );
  }
  if (failedDefinition) {
    return (
      <PartProblemNote
        problem={failedDefinition.error}
        what="form’s questions"
        onRetry={() => void failedDefinition.refetch()}
      />
    );
  }
  if (!form || !definitions) return <Skeleton className="h-24 w-full" />;

  return (
    <div data-slot="step-form-answers">
      <AttrValues
        definitions={definitions}
        values={form.values ?? {}}
        filePlace={filesOfParticipantStep(auctionId, participantId, step.stepId)}
      />
    </div>
  );
}
