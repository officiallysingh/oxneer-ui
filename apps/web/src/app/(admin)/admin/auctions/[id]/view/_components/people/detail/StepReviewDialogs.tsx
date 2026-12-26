'use client';

import type { Auction } from '@oxneer/api';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';

import type { StepReviewActions } from '../../../_hooks/useStepReview';
import { displayNameOf } from '../../../_lib/people';
import { confirmQuestionOf, rejectWarningOf } from '../../../_lib/step-actions';
import { RejectStepDialog } from './RejectStepDialog';

interface StepReviewDialogsProps {
  auction: Auction;
  review: StepReviewActions;
}

/** What confirming and rejecting a step ask before they are done. */
export function StepReviewDialogs({ auction, review }: StepReviewDialogsProps) {
  const { askedAbout } = review;
  if (!askedAbout) return null;

  const { participant, step } = askedAbout;
  const who = displayNameOf(participant);

  if (askedAbout.action === 'confirm') {
    const question = confirmQuestionOf(step, who);
    return (
      <ConfirmDialog
        open
        tone="default"
        title={question.title}
        description={question.description}
        confirmLabel="Confirm step"
        onConfirm={() => void review.confirm()}
        onCancel={review.close}
      />
    );
  }
  return (
    <RejectStepDialog
      key={step.stepId}
      stepName={step.name}
      who={who}
      warning={rejectWarningOf(step, auction)}
      reasonRefusal={review.reasonRefusal}
      onClose={review.close}
      onReject={review.reject}
    />
  );
}
