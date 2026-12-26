'use client';

import { useEffect, useRef } from 'react';
import type { Auction, Participant } from '@oxneer/api';
import { cn } from '@oxneer/ui';

import { Pill } from '@/components/common/admin/Pill';
import { DateTime } from '@/components/common/DateTime';
import { useSession } from '@/hooks/useSession';

import type { ActForParticipant as Acting } from '../../../_hooks/useActForParticipant';
import type { StepReviewActions } from '../../../_hooks/useStepReview';
import { dueAfterAwardText, type StepDetail, type StepDue } from '../../../_lib/participant-detail';
import { STEP_STATE_LOOK } from '../../../_lib/people-display';
import { canActFor, type StepMoment } from '../../../_lib/step-actions';
import { ActForParticipant } from './ActForParticipant';
import { MoneyNotTaken, StepEvidence } from './StepEvidence';
import { StepFiles } from './StepFiles';
import { StepHistory } from './StepHistory';
import { StepReview } from './StepReview';

interface StepCardProps {
  auction: Auction;
  participant: Participant;
  step: StepDetail;
  /** The address names this step: it is scrolled into view and marked. */
  isOpenedOn: boolean;
  /** The auction and the time: what can still be done to the step. */
  moment: StepMoment;
  review: StepReviewActions;
  acting: Acting;
}

/** One step of a participant: its state, by when it is due, what was given, its files and history. */
export function StepCard({
  auction,
  participant,
  step,
  isOpenedOn,
  moment,
  review,
  acting,
}: StepCardProps) {
  const card = useRef<HTMLElement>(null);
  const { viewer } = useSession();
  const auctionId = auction.id ?? '';
  const { currency } = auction.settings;
  // A due time is the auction's time.
  const timeZone = auction.settings.timeZone ?? undefined;
  const look = STEP_STATE_LOOK[step.state];
  const isOpen = step.state === 'PENDING' || step.state === 'REJECTED';

  useEffect(() => {
    if (isOpenedOn) card.current?.scrollIntoView({ block: 'start' });
  }, [isOpenedOn]);

  return (
    <article
      ref={card}
      data-slot="step-card"
      data-state={step.state}
      data-opened-on={isOpenedOn || undefined}
      aria-label={step.name}
      className={cn(
        'scroll-mt-4 space-y-3 rounded-lg border border-border bg-card p-4',
        isOpenedOn && 'border-primary ring-1 ring-primary',
      )}
    >
      <header className="space-y-1.5">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
          <h4 className="min-w-0 break-words text-sm font-semibold text-foreground">{step.name}</h4>
          <Pill tone={look.tone} dot>
            {look.label}
          </Pill>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {step.mandatory !== null && (
            <Pill tone="outline">{step.mandatory ? 'Mandatory' : 'Optional'}</Pill>
          )}
          {step.phase === 'POST_AUCTION' && <Pill tone="outline">Winner’s step</Pill>}
          {step.missed && <Pill tone="destructive">Deadline missed</Pill>}
          {step.doneForThemAt && (
            <span data-slot="done-for-them" className="flex flex-wrap items-center gap-x-1.5">
              <Pill tone="info">Done for the participant</Pill>
              <span className="text-xs text-muted-foreground">
                on <DateTime value={step.doneForThemAt} />
              </span>
            </span>
          )}
        </div>
        {/* A due time matters while the step is still to be done. */}
        {isOpen && step.due && <DueLine due={step.due} timeZone={timeZone} />}
      </header>

      {step.state === 'REJECTED' && step.rejectionReason && (
        <p
          data-slot="rejection-reason"
          className="break-words rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-foreground"
        >
          <span className="font-medium">Rejected:</span> {step.rejectionReason}
        </p>
      )}

      <StepEvidence
        auctionId={auctionId}
        currency={currency}
        participant={participant}
        step={step}
      />

      <MoneyNotTaken currency={currency} step={step} />

      {step.takesFiles && (
        <StepFiles
          auctionId={auctionId}
          participantId={participant.id ?? ''}
          step={step}
          canDelete={canActFor(step, participant, moment, viewer)}
        />
      )}

      <StepReview participant={participant} step={step} moment={moment} review={review} />

      <ActForParticipant
        auction={auction}
        participant={participant}
        step={step}
        moment={moment}
        acting={acting}
      />

      <div className="border-t border-border pt-3">
        <StepHistory lines={step.history} />
      </div>
    </article>
  );
}

function DueLine({ due, timeZone }: { due: StepDue; timeZone: string | undefined }) {
  if (due.kind === 'after-award') {
    return (
      <p data-slot="step-due" className="text-[13px] text-muted-foreground">
        {dueAfterAwardText(due.within)}
      </p>
    );
  }
  if (due.at === null) return null;

  return (
    <p data-slot="step-due" className="text-[13px] text-muted-foreground">
      {due.kind === 'at' ? 'Due by ' : 'Due before the entry closes on '}
      <DateTime value={new Date(due.at).toISOString()} auctionZone={timeZone} />
    </p>
  );
}
