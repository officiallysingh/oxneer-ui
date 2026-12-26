'use client';

import { useId } from 'react';
import { Loader2 } from 'lucide-react';
import type { Participant } from '@oxneer/api';
import { Button } from '@oxneer/ui';

import { useSession } from '@/hooks/useSession';
import { P } from '@/lib/permissions';

import type { StepReviewActions } from '../../../_hooks/useStepReview';
import type { StepDetail } from '../../../_lib/participant-detail';
import { takesPart } from '../../../_lib/people';
import { isReviewAction, stepActions, type StepMoment } from '../../../_lib/step-actions';

interface StepReviewProps {
  participant: Participant;
  step: StepDetail;
  moment: StepMoment;
  review: StepReviewActions;
}

/**
 * What a submitted step waits for, and for who may review it the two answers: confirm, or reject
 * with a reason. Once the step's time has passed both stay, disabled, with why.
 */
export function StepReview({ participant, step, moment, review }: StepReviewProps) {
  const { viewer } = useSession();
  const reasonId = useId();
  if (step.state !== 'SUBMITTED' || !takesPart(participant)) return null;

  // The step's other actions (a change in the participant's place) are not answers to it.
  const states = stepActions(step, participant, moment, viewer).filter((state) =>
    isReviewAction(state.action),
  );
  if (states.length === 0) {
    return (
      <p data-slot="step-review" className="text-sm font-medium text-warning">
        {viewer.can(P.participants.reviewSteps)
          ? 'Waits for your confirmation.'
          : 'Waits for an auctioneer’s confirmation.'}
      </p>
    );
  }

  const closedBecause = states.find((state) => !state.enabled);
  const whyClosed = closedBecause && !closedBecause.enabled ? closedBecause.reason : null;
  const isBusy = review.busyStepId === step.stepId;
  const isDisabled = whyClosed !== null || isBusy;

  return (
    <div data-slot="step-review" className="space-y-2">
      {whyClosed ? (
        <p id={reasonId} data-slot="step-review-closed" className="text-sm text-muted-foreground">
          Not confirmed. {whyClosed}
        </p>
      ) : (
        <p className="text-sm font-medium text-warning">Waits for your confirmation.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={isDisabled}
          aria-describedby={whyClosed ? reasonId : undefined}
          onClick={() => review.ask('confirm', participant, step)}
        >
          {isBusy && <Loader2 className="animate-spin" />}
          Confirm
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={isDisabled}
          aria-describedby={whyClosed ? reasonId : undefined}
          onClick={() => review.ask('reject', participant, step)}
        >
          Reject…
        </Button>
      </div>
    </div>
  );
}
