'use client';

import type { Auction, OwnParticipant, Step } from '@oxneer/api';

import { Pill } from '@/components/common/admin/Pill';
import { wordsOf } from '@/components/common/auction/direction-words';

import {
  kindInWords,
  progressOn,
  stateInWords,
  stateOf,
  stepsOfPhase,
} from '../_lib/step-progress';
import { invitationStatusOf, takesPartWith, type ViewerState } from '../_lib/viewer-state';

interface AuctionStepsProps {
  auction: Auction;
  /** The viewer's own record: their progress is shown once they take part. */
  record: OwnParticipant | null;
  state: ViewerState;
}

/** Why the steps can only be read yet, for someone who has an answer to give first. */
function readOnlyHintOf(state: ViewerState): string | null {
  if (state.kind === 'INVITED') return 'Accept the invitation to start.';
  if (state.kind === 'CAN_JOIN') return 'Join to start.';
  if (state.kind === 'VISITOR') return 'Sign in and join to start.';
  return null;
}

/**
 * The steps the auction asks of its participants: those before it, which let a person in, and
 * those after it, which the winner settles. Everyone reads them, so that a person sees what is
 * asked before deciding; someone who takes part also reads how far they are with each.
 */
export function AuctionSteps({ auction, record, state }: AuctionStepsProps) {
  const before = stepsOfPhase(auction.workflow, 'PRE_AUCTION');
  const after = stepsOfPhase(auction.workflow, 'POST_AUCTION');
  // A record that only says "invited" or "told about it" holds progress nobody has worked on.
  const ownRecord = takesPartWith(invitationStatusOf(auction, record)) ? record : null;
  const hint = readOnlyHintOf(state);

  return (
    <section aria-labelledby="auction-steps" data-slot="auction-steps" className="space-y-5">
      <div>
        <h2 id="auction-steps" className="font-display text-xl font-semibold text-foreground">
          Steps to take part
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          What a participant does before the auction, and what the winner does after it.
          {hint && ` ${hint}`}
        </p>
      </div>

      <StepList
        title="Before the auction"
        none={`Nothing is asked before this auction: whoever takes part can ${wordsOf(auction).offer}.`}
        steps={before}
        record={ownRecord}
      />
      {after.length > 0 && (
        <StepList title="After the auction, for the winner" steps={after} record={ownRecord} />
      )}
    </section>
  );
}

interface StepListProps {
  title: string;
  /** What to say when the phase has no step. */
  none?: string;
  steps: Step[];
  record: OwnParticipant | null;
}

function StepList({ title, none, steps, record }: StepListProps) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {steps.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{none}</p>
      ) : (
        <ol className="mt-2 divide-y divide-border rounded-xl border border-border bg-card">
          {steps.map((step, index) => (
            <StepRow key={step.id ?? index} step={step} number={index + 1} record={record} />
          ))}
        </ol>
      )}
    </div>
  );
}

/** A step left with its kind's own name says its kind already: "Terms and Conditions". */
function namesItsKind(name: string, kind: string): boolean {
  return name.trim().toLowerCase() === kind.toLowerCase();
}

function StepRow({
  step,
  number,
  record,
}: {
  step: Step;
  number: number;
  record: OwnParticipant | null;
}) {
  const progress = progressOn(record, step);
  const words = progress ? stateInWords(progress) : null;
  const kind = kindInWords(step);

  return (
    <li
      data-slot="auction-step"
      data-state={progress ? stateOf(progress) : undefined}
      className="flex gap-3 p-4"
    >
      <span
        aria-hidden
        className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold tabular-nums text-muted-foreground"
      >
        {number}
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="font-medium text-foreground">{step.name}</p>
          {words && <Pill tone={words.tone}>{words.text}</Pill>}
        </div>
        <p className="text-xs text-muted-foreground">
          {namesItsKind(step.name, kind) ? '' : `${kind} · `}
          {step.mandatory ? 'Required' : 'Optional'}
        </p>
        {progress?.rejectionReason && (
          <p className="text-sm text-destructive">{progress.rejectionReason}</p>
        )}
      </div>
    </li>
  );
}
