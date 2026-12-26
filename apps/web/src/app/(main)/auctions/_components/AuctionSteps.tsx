'use client';

import type { ReactNode } from 'react';
import { labelOf, type Auction } from '@oxneer/api';
import { Button, cn } from '@oxneer/ui';
import { Loader2 } from 'lucide-react';

import { Pill } from '@/components/common/admin/Pill';
import { wordsOf } from '@/components/common/auction/direction-words';
import { DateTime } from '@/components/common/DateTime';

import { stepsLeftOf, type Checklist, type ChecklistStep } from '../_lib/step-checklist';
import { kindInWords, STATE_IN_WORDS } from '../_lib/step-progress';
import { missedDeadlineInWords, stepsLeftInWords } from '../_lib/step-words';
import type { ViewerState } from '../_lib/viewer-state';

interface AuctionStepsProps {
  auction: Auction;
  /** Every step with what it is to the person who looks. */
  checklist: Checklist;
  state: ViewerState;
  onSkip: (stepId: string) => void;
  /** The step being skipped right now, or null. */
  skippingStepId: string | null;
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
 * asked before deciding; someone who takes part also reads how far they are with each, until
 * when it can be done, and what the auctioneer did about it.
 */
export function AuctionSteps({
  auction,
  checklist,
  state,
  onSkip,
  skippingStepId,
}: AuctionStepsProps) {
  const words = wordsOf(auction);
  const zone = auction.settings.timeZone;
  const hint = readOnlyHintOf(state);
  const isTheWinners = checklist.after.some((entry) => entry.state !== null);
  const list = { zone, onSkip, skippingStepId };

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

      {(state.kind === 'STEPS_OPEN' || state.kind === 'READY') && (
        <StepsLeft checklist={checklist} offer={words.offer} />
      )}

      <StepList
        title="Before the auction"
        none={`Nothing is asked before this auction: whoever takes part can ${words.offer}.`}
        steps={checklist.before}
        {...list}
      />
      {checklist.after.length > 0 && (
        <StepList
          title={
            isTheWinners
              ? 'After the auction, for you as the winner'
              : 'After the auction, for the winner'
          }
          note={missedDeadlineInWords(auction)}
          steps={checklist.after}
          {...list}
        />
      )}
    </section>
  );
}

const SUMMARY_TONE = {
  success: 'border-success/30 bg-success/10 text-success',
  info: 'border-info/30 bg-info/10 text-info',
  neutral: 'border-border bg-muted/40 text-foreground',
} as const;

/** How far the person is from their first offer. */
function StepsLeft({ checklist, offer }: { checklist: Checklist; offer: string }) {
  const left = stepsLeftInWords(stepsLeftOf(checklist.before), offer);

  return (
    <p
      data-slot="steps-left"
      role="status"
      className={cn('rounded-lg border px-4 py-3 text-sm font-medium', SUMMARY_TONE[left.tone])}
    >
      {left.text}
    </p>
  );
}

interface StepListProps {
  title: string;
  /** What to say when the phase has no step. */
  none?: string;
  /** What else there is to know about the phase. */
  note?: string | null;
  steps: ChecklistStep[];
  zone: string;
  onSkip: (stepId: string) => void;
  skippingStepId: string | null;
}

function StepList({ title, none, note, steps, zone, onSkip, skippingStepId }: StepListProps) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {steps.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{none}</p>
      ) : (
        <ol className="mt-2 divide-y divide-border rounded-xl border border-border bg-card">
          {steps.map((entry) => (
            <StepRow
              key={entry.step.id ?? entry.number}
              entry={entry}
              zone={zone}
              onSkip={onSkip}
              isSkipping={skippingStepId !== null && skippingStepId === entry.step.id}
            />
          ))}
        </ol>
      )}
      {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

/** A step left with its kind's own name says its kind already: "Terms and Conditions". */
function namesItsKind(name: string, kind: string): boolean {
  return name.trim().toLowerCase() === kind.toLowerCase();
}

/** What the auctioneer wrote about the step. Left unwritten, the backend puts the kind's name there. */
function descriptionOf({ step }: ChecklistStep): string | null {
  const description = step.description?.trim();
  if (!description || description === labelOf(step.type)) return null;
  return description;
}

interface StepRowProps {
  entry: ChecklistStep;
  zone: string;
  onSkip: (stepId: string) => void;
  isSkipping: boolean;
}

function StepRow({ entry, zone, onSkip, isSkipping }: StepRowProps) {
  const { step, state } = entry;
  const kind = kindInWords(step);
  const description = descriptionOf(entry);
  const stateWords = state ? STATE_IN_WORDS[state] : null;

  return (
    <li data-slot="auction-step" data-state={state ?? undefined} className="flex gap-3 p-4">
      <span
        aria-hidden
        className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold tabular-nums text-muted-foreground"
      >
        {entry.number}
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p data-slot="step-name" className="font-medium text-foreground">
            {step.name}
          </p>
          {stateWords && <Pill tone={stateWords.tone}>{stateWords.text}</Pill>}
        </div>
        <p className="text-xs text-muted-foreground">
          {namesItsKind(step.name, kind) ? '' : `${kind} · `}
          {step.mandatory ? 'Required' : 'Optional'}
        </p>
        <DueTime entry={entry} zone={zone} />
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
        {entry.rejectionReason && (
          <p data-slot="step-rejection" className="text-sm text-destructive">
            {entry.rejectionReason}
          </p>
        )}
        <DoneByAuctioneer entry={entry} zone={zone} />
        <WhyClosed entry={entry} zone={zone} />
        {entry.canSkip && step.id && (
          <div className="pt-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onSkip(step.id!)}
              disabled={isSkipping}
              aria-label={`Skip “${step.name}”`}
            >
              {isSkipping && <Loader2 className="animate-spin" aria-hidden />}
              {isSkipping ? 'Skipping…' : 'Skip'}
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}

interface EntryProps {
  entry: ChecklistStep;
  zone: string;
}

/** Until when the step can be done. Not for a step that is done, nor one whose time has passed. */
function DueTime({ entry, zone }: EntryProps) {
  const isDone = entry.state === 'COMPLETED';
  const isOver =
    entry.work.how === 'NONE' &&
    entry.work.why !== 'NOT_TAKING_PART' &&
    entry.work.why !== 'WAITS_FOR_EARLIER';
  if (!entry.dueAt || isDone || isOver) return null;

  return (
    <p data-slot="step-due" className="text-xs text-muted-foreground">
      Due <DateTime value={entry.dueAt} auctionZone={zone} />
    </p>
  );
}

/** The mark of a step the auctioneer did in the person's place, which the backend asks for. */
function DoneByAuctioneer({ entry, zone }: EntryProps) {
  if (!entry.doneOnBehalfAt) return null;
  const when = <DateTime value={entry.doneOnBehalfAt} auctionZone={zone} />;
  const cannotCorrect = entry.work.how === 'NONE';

  return (
    <StepNote slot="step-done-for-you" tone="info">
      {entry.state === 'SKIPPED' ? (
        <>Skipped for you by the auctioneer on {when}.</>
      ) : (
        <>Entered by the auctioneer on {when}. Please check it.</>
      )}
      {cannotCorrect && ' Contact the auctioneer if something is wrong.'}
    </StepNote>
  );
}

/** Why a step the person has cannot be worked on now, where that is not plain from its state. */
function WhyClosed({ entry, zone }: EntryProps) {
  if (entry.work.how !== 'NONE') return null;

  switch (entry.work.why) {
    case 'DEADLINE_PASSED':
      return (
        <StepNote slot="step-closed" tone="muted">
          The deadline for this step passed at <DateTime value={entry.dueAt} auctionZone={zone} />.
        </StepNote>
      );
    case 'MISSED':
      return (
        <StepNote slot="step-closed" tone="destructive">
          Deadline missed. The auctioneer now decides: they can complete this step for you or end
          the auction. Contact them if you have already paid.
        </StepNote>
      );
    case 'WAITS_FOR_EARLIER':
      return (
        <StepNote slot="step-closed" tone="muted">
          Complete {inWords(entry.waitsFor.map((step) => `“${step.name}”`))} before making this
          payment.
        </StepNote>
      );
    default:
      return null;
  }
}

/** "A", "A and B", "A, B and C". */
function inWords(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

const NOTE_TONE = {
  info: 'text-info',
  muted: 'text-muted-foreground',
  destructive: 'text-destructive',
} as const;

function StepNote({
  slot,
  tone,
  children,
}: {
  slot: string;
  tone: keyof typeof NOTE_TONE;
  children: ReactNode;
}) {
  return (
    <p data-slot={slot} className={cn('text-sm', NOTE_TONE[tone])}>
      {children}
    </p>
  );
}
