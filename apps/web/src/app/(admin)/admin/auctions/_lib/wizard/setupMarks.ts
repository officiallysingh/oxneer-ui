/**
 * What the wizard's navigator says of each screen. Nothing here is worked out by the UI: a
 * screen is complete, or lacks something, because the setup summary says so (brief B).
 */
import type { AuctionSetupSummary, AuctionStatusName, SetupStepSummary } from '@oxneer/api';

export type SetupMarkTone = 'todo' | 'done' | 'fix';

export interface SetupMark {
  tone: SetupMarkTone;
  /** "Not set", "Complete", "2 missing". */
  text: string;
  /** What to notice before publishing. It blocks nothing. */
  warnings: number;
}

const NOT_SET: SetupMark = { tone: 'todo', text: 'Not set', warnings: 0 };

/** The mark of one setup screen. Without its summary (not read yet, no auction yet) it is not set. */
export function setupMarkOf(step: SetupStepSummary | undefined): SetupMark {
  if (!step) return NOT_SET;

  const warnings = step.warnings?.length ?? 0;
  if (step.complete) return { tone: 'done', text: 'Complete', warnings };

  // A screen nothing was saved on yet has no points; what it lacks is then simply everything.
  const nothingSaved = (step.points?.length ?? 0) === 0;
  if (nothingSaved) return { ...NOT_SET, warnings };

  const missing = step.missing?.length ?? 0;
  return { tone: 'fix', text: missing > 0 ? `${missing} missing` : 'Not complete', warnings };
}

/** "Complete · 1 warning": the mark with its warnings, as the navigator writes it. */
export function markText(mark: SetupMark): string {
  if (mark.warnings === 0) return mark.text;
  return `${mark.text} · ${mark.warnings} ${mark.warnings === 1 ? 'warning' : 'warnings'}`;
}

/** How many things the setup still lacks, over all its screens. */
export function missingCount(summary: AuctionSetupSummary): number {
  return Object.values(summary.steps ?? {}).reduce(
    (count, step) => count + (step.missing?.length ?? 0),
    0,
  );
}

/** How many warnings the setup has, over all its screens. */
export function warningCount(summary: AuctionSetupSummary): number {
  return Object.values(summary.steps ?? {}).reduce(
    (count, step) => count + (step.warnings?.length ?? 0),
    0,
  );
}

/** The statuses in which an auction can still be cancelled, so that a new one can be set up instead. */
const CANCELLABLE: readonly AuctionStatusName[] = ['PUBLISHED', 'LIVE'];

/**
 * Why nothing on the setup screens can be changed, and what to do about a mistake. `label` is
 * the status in the platform's word: "Published".
 */
export function frozenNote(status: AuctionStatusName, label: string): string {
  const wayOut = CANCELLABLE.includes(status)
    ? 'To change it, cancel the auction and set up a new one.'
    : 'To change something, set up a new auction.';
  return `${label}: setup is frozen. ${wayOut}`;
}

/** The mark of "Review and publish": whether the auction can be published, in the summary's word. */
export function reviewMarkOf(summary: AuctionSetupSummary | undefined, frozen: boolean): SetupMark {
  if (frozen) return { tone: 'done', text: 'Published', warnings: 0 };
  if (!summary) return { tone: 'todo', text: 'Not ready yet', warnings: 0 };
  if (summary.publishable) return { tone: 'done', text: 'Ready to publish', warnings: 0 };

  const missing = missingCount(summary);
  return { tone: 'fix', text: missing > 0 ? `${missing} missing` : 'Not ready yet', warnings: 0 };
}
