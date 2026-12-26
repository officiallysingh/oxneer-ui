'use client';

import { Loader2 } from 'lucide-react';
import type { Auction, Participant } from '@oxneer/api';
import { Button, type ButtonProps } from '@oxneer/ui';

import { useSession } from '@/hooks/useSession';

import type { ActAction, ActForParticipant as Acting } from '../../../_hooks/useActForParticipant';
import { actLabelOf, missedTextOf } from '../../../_lib/act-for-participant';
import type { StepDetail } from '../../../_lib/participant-detail';
import { isReviewAction, stepActions, type StepMoment } from '../../../_lib/step-actions';

interface ActForParticipantProps {
  auction: Auction;
  participant: Participant;
  step: StepDetail;
  moment: StepMoment;
  acting: Acting;
}

/** How much an action stands out: what keeps the step moving first, what ends things last. */
function variantOf(action: ActAction, step: StepDetail): ButtonProps['variant'] {
  if (action === 'acceptLate') return 'default';
  // A missed step waits for exactly this.
  if (action === 'complete' && step.missed) return 'default';
  if (action === 'skip') return 'ghost';
  return 'outline';
}

/**
 * What the auctioneer can do to a step themselves: complete it in the participant's place,
 * change what was given, skip an optional one, take or decline money the step holds, and end
 * the auction over a step the winner missed. Each opens a dialog that asks first.
 */
export function ActForParticipant({
  auction,
  participant,
  step,
  moment,
  acting,
}: ActForParticipantProps) {
  const { viewer } = useSession();
  const states = stepActions(step, participant, moment, viewer).filter(
    (state) => !isReviewAction(state.action),
  );
  if (states.length === 0 && !step.missed) return null;

  const isBusy = acting.busyStepId === step.stepId;

  return (
    <div data-slot="act-for-participant" className="space-y-2">
      {step.missed && (
        <p
          role="status"
          data-slot="step-missed"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-foreground"
        >
          {missedTextOf(auction)}
        </p>
      )}
      {states.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {states.map((state) => {
            const action = state.action as ActAction;
            return (
              <Button
                key={action}
                size="sm"
                variant={variantOf(action, step)}
                className={
                  action === 'declareDefault'
                    ? 'text-destructive hover:text-destructive'
                    : undefined
                }
                disabled={!state.enabled || isBusy}
                onClick={() => acting.ask(action, participant, step)}
              >
                {isBusy && action === states[0]?.action && <Loader2 className="animate-spin" />}
                {actLabelOf(action, step)}
              </Button>
            );
          })}
        </div>
      )}
    </div>
  );
}
