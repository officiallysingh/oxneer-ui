import type { Participant, Step } from '@oxneer/api';
import { cn } from '@oxneer/ui';

import { Pill } from '@/components/common/admin/Pill';

import { eligibilityOf, progressInWords, stepCountsOf, whyNotTakingPart } from '../../_lib/people';

/** "3 of 4 steps done, 1 waiting for you": what waits for the auctioneer stands out. */
export function StepsProgress({ participant }: { participant: Participant }) {
  const counts = stepCountsOf(participant);

  return (
    <span
      data-slot="steps-progress"
      className={cn(
        'text-sm',
        counts.waiting > 0 ? 'font-medium text-warning' : 'text-muted-foreground',
      )}
    >
      {progressInWords(counts)}
    </span>
  );
}

interface OfferEligibilityProps {
  participant: Participant;
  /** The auction's steps; without them nobody can say which are mandatory. */
  steps: readonly Step[] | undefined;
}

/**
 * Whether the participant may make offers. Someone who does not take part gets the reason in
 * place of a verdict; a viewer who may not read the auction's steps gets none.
 */
export function OfferEligibility({ participant, steps }: OfferEligibilityProps) {
  const whyNot = whyNotTakingPart(participant);
  if (whyNot) {
    return (
      <span data-slot="offer-eligibility" className="text-[13px] text-muted-foreground">
        {whyNot}
      </span>
    );
  }

  const eligibility = eligibilityOf(participant, steps);
  if (eligibility === 'unknown') return <span className="text-muted-foreground">—</span>;

  return (
    <span data-slot="offer-eligibility" data-eligible={eligibility === 'eligible'}>
      {eligibility === 'eligible' ? (
        <Pill tone="success" dot>
          Eligible to make offers
        </Pill>
      ) : (
        <Pill tone="warning" dot>
          Not eligible yet
        </Pill>
      )}
    </span>
  );
}
