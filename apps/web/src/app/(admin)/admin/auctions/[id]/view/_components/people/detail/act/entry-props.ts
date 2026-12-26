import type { Auction } from '@oxneer/api';

import type { ActAskedAbout, ActForParticipant } from '../../../../_hooks/useActForParticipant';
import type { EntryDialogWords } from '../../../../_lib/act-for-participant';

/** What every kind of entry is given: the step it is for, the dialog's words and how to save. */
export interface EntryProps {
  auction: Auction;
  asked: ActAskedAbout;
  words: EntryDialogWords;
  acting: ActForParticipant;
}

/** What the backend refused of the last entry, apart. */
export function refusedOf(acting: ActForParticipant): {
  fields: Record<string, string>;
  said: string | null;
} {
  const { refusal } = acting;
  if (!refusal) return { fields: {}, said: null };
  if (refusal.kind === 'blocked') return { fields: {}, said: refusal.text };
  return { fields: refusal.fields, said: refusal.text };
}
