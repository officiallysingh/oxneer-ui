'use client';

import type { Auction } from '@oxneer/api';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Skeleton,
} from '@oxneer/ui';

import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { ProblemState } from '@/components/common/admin/ProblemState';

import { useNow } from '@/hooks/useNow';

import { useActForParticipant } from '../../../_hooks/useActForParticipant';
import { useParticipantDetail } from '../../../_hooks/useParticipantDetail';
import { useStepReview } from '../../../_hooks/useStepReview';
import { namedStepNotFoundText } from '../../../_lib/participant-detail';
import { displayNameOf, whyNotTakingPart } from '../../../_lib/people';
import { ParticipantIdentity } from '../ParticipantIdentity';
import { ActForParticipantDialogs } from './ActForParticipantDialogs';
import { ParticipantSummary } from './ParticipantSummary';
import { StepCard } from './StepCard';
import { StepReviewDialogs } from './StepReviewDialogs';

interface ParticipantDetailSheetProps {
  auction: Auction;
  /** Whose detail to show; null closes the sheet. */
  participantId: string | null;
  /** The step the address names: the sheet opens on it. */
  stepId: string | null;
  onClose: () => void;
}

/**
 * One participant, from the side: who they are, where their invitation stands, and every step
 * opened for them with what they gave.
 */
export function ParticipantDetailSheet({
  auction,
  participantId,
  stepId,
  onClose,
}: ParticipantDetailSheetProps) {
  return (
    <Sheet open={participantId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        data-slot="participant-detail"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-[560px]"
      >
        {participantId && (
          <ParticipantDetail
            key={participantId}
            auction={auction}
            participantId={participantId}
            stepId={stepId}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

interface ParticipantDetailProps {
  auction: Auction;
  participantId: string;
  stepId: string | null;
}

function ParticipantDetail({ auction, participantId, stepId }: ParticipantDetailProps) {
  const detail = useParticipantDetail(auction, participantId);
  const review = useStepReview(auction.id);
  const acting = useActForParticipant(auction.id);
  // The entry's close passes while the sheet is open.
  const moment = { auction, now: useNow().getTime() };
  const { participant } = detail;

  if (!participant) {
    return (
      <>
        <SheetHeader className="border-b border-border px-5 py-4 text-left">
          <SheetTitle>Participant</SheetTitle>
          <SheetDescription className="sr-only">
            The participant’s steps and what they gave.
          </SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {detail.isLoading ? (
            <DetailSkeleton />
          ) : (
            <ProblemState problem={detail.problem} what="participant" onRetry={detail.readAgain} />
          )}
        </div>
      </>
    );
  }

  const whyNot = whyNotTakingPart(participant);
  const stepNotFound = namedStepNotFoundText(detail.steps, stepId, displayNameOf(participant));
  return (
    <>
      <SheetHeader className="border-b border-border px-5 py-4 pr-12 text-left">
        <SheetTitle className="sr-only">{displayNameOf(participant)}</SheetTitle>
        <SheetDescription className="sr-only">
          The participant’s steps and what they gave.
        </SheetDescription>
        <ParticipantIdentity participant={participant} />
      </SheetHeader>

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {detail.isStale && (
          <ErrorAlert message="The participant could not be read again. This shows what was read last." />
        )}

        <ParticipantSummary participant={participant} setupSteps={detail.setupSteps} />

        <section aria-label="Steps" className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">Steps</h3>
          {whyNot && (
            <p data-slot="not-taking-part" className="text-sm text-muted-foreground">
              {whyNot}
              {detail.steps.length > 0 && ': the steps are shown as they stand.'}
            </p>
          )}
          {detail.steps.length === 0 && !whyNot && (
            <p className="text-sm text-muted-foreground">
              This auction asks nothing of its participants before it starts.
            </p>
          )}
          {stepNotFound && (
            <p
              role="status"
              data-slot="named-step-not-found"
              className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-foreground"
            >
              {stepNotFound}
            </p>
          )}
          {detail.steps.map((step) => (
            <StepCard
              key={`${step.stepId}-${step.awardId ?? ''}`}
              auction={auction}
              participant={participant}
              step={step}
              isOpenedOn={step.stepId === stepId}
              moment={moment}
              review={review}
              acting={acting}
            />
          ))}
        </section>
      </div>

      <StepReviewDialogs auction={auction} review={review} />
      <ActForParticipantDialogs auction={auction} acting={acting} />
    </>
  );
}

/** The sheet while the participant is read: the identity, the facts, two steps. */
function DetailSkeleton() {
  return (
    <div aria-busy aria-label="Reading the participant" className="space-y-5">
      <div className="flex items-center gap-2.5">
        <Skeleton className="h-9 w-9 rounded-full" />
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-28" />
        </div>
      </div>
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}
