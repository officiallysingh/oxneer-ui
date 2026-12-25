'use client';

import type { AuctionPolicyInput, Evaluation, WorkflowStepInput } from '@oxneer/api';

import { useAuctionSetupIfCreated } from '../../../_context';
import { usePolicyPreview, useStepPreview } from '../../../_hooks/usePreview';
import { describedPolicy, describedStep, type Described } from '../../../_lib/wizard/described';

const LABEL = 'The platform’s description';

/** A rule or a step in the platform's words: its line, its full text, what it says besides. */
export function DescribedText({ described }: { described: Described }) {
  const { line, text, notes } = described;
  return (
    <div className="space-y-0.5">
      {line && <p className="text-xs leading-snug font-medium text-foreground">{line}</p>}
      {text && <p className="text-[11px] leading-snug text-muted-foreground">{text}</p>}
      {notes.map((note) => (
        <p key={note} className="text-[11px] leading-snug text-muted-foreground">
          {note}
        </p>
      ))}
    </div>
  );
}

/**
 * How the platform describes the rule or the step being edited: its one line, its full text and
 * what it says besides, as the participants and the review will read them. The words are the
 * platform's, never the screen's. Nothing is shown while there is nothing to say.
 */
export function LiveDescription({ described }: { described: Described | null }) {
  if (!described) return null;

  return (
    <div
      data-slot="live-description"
      role="status"
      aria-label={LABEL}
      className="rounded-md bg-muted/50 px-3 py-2"
    >
      <p className="mb-1 text-[11px] leading-snug text-muted-foreground">
        As the platform describes it
      </p>
      <DescribedText described={described} />
    </div>
  );
}

/** The platform's description of one policy as it would be saved, or of none. */
export function PolicyDescription({ policy }: { policy: AuctionPolicyInput | null }) {
  const auctionId = useAuctionSetupIfCreated()?.auctionId ?? null;
  const evaluations = usePolicyPreview(auctionId, policy);
  // One policy, one evaluation: under its name, or under that of its kind when it carries none.
  const evaluation = evaluations ? (Object.values(evaluations)[0] ?? null) : null;

  return <LiveDescription described={describedPolicy(evaluation)} />;
}

/** The platform's description of one price rule, read from the preview of all of them. */
export function RuleDescription({ evaluation }: { evaluation: Evaluation | null }) {
  return <LiveDescription described={describedPolicy(evaluation)} />;
}

/** The platform's description of a step as it would be saved, or of none. */
export function StepDescription({ step }: { step: WorkflowStepInput | null }) {
  const auctionId = useAuctionSetupIfCreated()?.auctionId ?? null;

  return <LiveDescription described={describedStep(useStepPreview(auctionId, step))} />;
}
