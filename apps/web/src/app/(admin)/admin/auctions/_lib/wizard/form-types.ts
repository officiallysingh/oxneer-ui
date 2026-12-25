/**
 * The forms a step can ask for, in the screen's words (setup.md, "Metadata: form types"). A step
 * takes one version of a form and keeps it: a newer one is picked by hand.
 */
import type { FormTypeChange, FormTypeChangeKind, FormTypeRevision } from '@oxneer/api';

/** The versions as they are offered: the latest, the one a new step takes, first. */
export function revisionsNewestFirst(revisions: readonly FormTypeRevision[]): FormTypeRevision[] {
  return [...revisions].sort((one, other) => (other.revision ?? 0) - (one.revision ?? 0));
}

/** "Version 2 (latest)". */
export function revisionLabel(revision: number, latest: number): string {
  return revision === latest ? `Version ${revision} (latest)` : `Version ${revision}`;
}

const CHANGE_WORDS: Record<FormTypeChangeKind, string> = {
  ADDED: 'Added',
  REMOVED: 'Removed',
  DATA_TYPE_CHANGED: 'Changed the type of',
  RULES_TIGHTENED: 'Stricter rules for',
  RULES_LOOSENED: 'Looser rules for',
  LABEL_CHANGED: 'Renamed',
  DISPLAY_CHANGED: 'Changed the look of',
};

/** What a version changed from the one before: "Removed experience · Added company". */
export function changesLine(changes: readonly FormTypeChange[] | null | undefined): string {
  return (changes ?? [])
    .flatMap((change) => (change.type ? [`${CHANGE_WORDS[change.type]} ${change.path ?? ''}`] : []))
    .join(' · ');
}

/** Who lets a participant's entry of the participation form through. */
export function approvalWords(manualApproval: boolean): string {
  return manualApproval ? 'approved by the auctioneer' : 'approved automatically';
}
