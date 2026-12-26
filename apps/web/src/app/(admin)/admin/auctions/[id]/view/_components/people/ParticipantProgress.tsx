import type { Participant, Step } from '@oxneer/api';

import { Pill } from '@/components/common/admin/Pill';

import { eligibilityOf, progressParts, stepCountsOf, whyNotTakingPart } from '../../_lib/people';
import { WaitingText } from './WaitingText';

/** "3 of 4 steps done, 1 waiting for you": what waits for the auctioneer stands out. */
export function StepsProgress({ participant }: { participant: Participant }) {
  const counts = stepCountsOf(participant);
  const parts = progressParts(counts);

  // One sentence, a part to a line: a narrow column never breaks inside a part.
  const sentence = parts.map((part, index) => (
    <span key={part} className="block whitespace-nowrap">
      {part}
      {index < parts.length - 1 && ', '}
    </span>
  ));

  if (counts.waiting > 0) return <WaitingText data-slot="steps-progress">{sentence}</WaitingText>;
  return (
    <span data-slot="steps-progress" className="inline-block text-sm text-muted-foreground">
      {sentence}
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
