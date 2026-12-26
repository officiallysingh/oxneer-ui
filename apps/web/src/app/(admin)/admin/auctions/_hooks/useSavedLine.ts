'use client';

import { useAuctionSetupIfCreated } from '../_context';

export interface SavedLine {
  /** The platform's line of the rule or step, or null while there is none to show. */
  line: string | null;
  /** The line is on its way: the summary is being read, for the first time or after a save. */
  isBeingRead: boolean;
}

/**
 * The line a saved rule or step is listed with: the setup summary's sentence about it, the same
 * one the review shows. After a save the line waits until the auction and its summary are read
 * again, so that a changed rule is never said in the words of what it was before.
 */
export function useSavedLine(id: string | null | undefined): SavedLine {
  const setup = useAuctionSetupIfCreated();
  if (!setup || setup.summaryFailed) return { line: null, isBeingRead: false };
  if (!setup.summary || setup.readingAgain) return { line: null, isBeingRead: true };
  return { line: (id && setup.savedLines.get(id)) || null, isBeingRead: false };
}
