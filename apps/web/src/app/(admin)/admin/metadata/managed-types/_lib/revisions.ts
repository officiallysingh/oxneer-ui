/** The revisions of a managed type, in the screen's words. */
import type { ManagedTypeRevision } from '@oxneer/api';

import { changesLine } from '@/app/(admin)/admin/auctions/_lib/wizard/form-types';

import type { KindWords } from './kinds';

/** Where a save of the fields was written. */
export interface WrittenRevision {
  revision: number;
  /** Whether the save made this revision, or changed it in place. */
  isNew: boolean;
}

/** The backend decides where a save of the fields goes; this says what it decided. */
export function writtenRevisionOf(written: number | null, latestBefore: number): WrittenRevision {
  const revision = written ?? latestBefore;
  return { revision, isNew: revision > latestBefore };
}

/** What a save of the fields did, said under the editor. */
export function savedSentence(written: WrittenRevision, words: KindWords): string {
  if (!written.isNew) {
    return `Saved in revision ${written.revision}: nothing that was saved with it had to change.`;
  }
  return (
    `Saved as revision ${written.revision}. ${capitalised(words.takers)} already using this ` +
    `${words.one} keep the revision they were saved with.`
  );
}

/** What a save of the fields will do, said before it. */
export function saveRule(latest: number, words: KindWords): string {
  return (
    `A change that could make saved values wrong (a field added, removed or renamed, another ` +
    `type of value, a stricter rule) makes revision ${latest + 1} once ${words.takenBy} was ` +
    `saved with revision ${latest}; ${words.takers} keep the revision they were saved with. ` +
    `Any other change is made in revision ${latest}.`
  );
}

/** What a revision changed from the one before, or why it lists nothing. */
export function changesOf(revision: ManagedTypeRevision): string {
  const changes = changesLine(revision.changes);
  if (changes) return changes;
  return revision.revision === 1 ? 'The first fields' : 'Nothing that changes saved values';
}

function capitalised(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}
