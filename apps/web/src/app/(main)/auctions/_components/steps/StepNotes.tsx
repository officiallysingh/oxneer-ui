'use client';

import type { ReactNode } from 'react';
import { cn } from '@oxneer/ui';

import { DateTime } from '@/components/common/DateTime';

import type { ChecklistStep } from '../../_lib/step-checklist';

interface EntryProps {
  entry: ChecklistStep;
  zone: string;
}

/** Until when the step can be done. Not for a step that is done, nor one whose time has passed. */
export function DueTime({ entry, zone }: EntryProps) {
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
export function DoneByAuctioneer({ entry, zone }: EntryProps) {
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
export function WhyClosed({ entry, zone }: EntryProps) {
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

export function StepNote({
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

/**
 * A ref for a message that appears while the person looks elsewhere in a long step: it is
 * brought into view when it appears.
 */
export function bringIntoView(message: HTMLElement | null): void {
  message?.scrollIntoView?.({ block: 'nearest' });
}
