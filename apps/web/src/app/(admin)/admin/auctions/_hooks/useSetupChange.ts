'use client';

/**
 * One change of a saved setup made on its own, through the wizard's frame: the write takes the
 * auction's version, and its answer is the setup's next one. Shared by what is changed one at a
 * time on a screen: a price rule, a policy, a step.
 */
import type { Written } from '@oxneer/api';
import { useState } from 'react';

import { tellProblem } from '@/lib/forms/show-problem';

import { isAnsweredBySetup, type AuctionSetup } from './useAuctionSetup';

/**
 * How a change ended. A refusal about what was changed comes back as its `Problem`: by default
 * the backend's sentence; for a thing with fields of its own, what is wrong at each.
 */
export type ChangeOutcome<Problem = string> =
  | { saved: true }
  /** `problem` is null when the refusal was told elsewhere: by the wizard's frame, or as a toast. */
  | { saved: false; problem: Problem | null };

export interface SetupChange<Problem = string> {
  /** A change is on its way: what could start another one waits. */
  busy: boolean;
  /** Makes the write; `afterwards` runs once it is saved, before the change counts as done. */
  attempt: (
    write: (ifMatch: string) => Promise<Written>,
    afterwards?: () => Promise<void>,
  ) => Promise<ChangeOutcome<Problem>>;
}

/** `refusalOf` reads the refusals that are about the thing changed, to be said beside it. */
export function useSetupChange<Problem = string>(
  setup: AuctionSetup,
  refusalOf: (error: unknown) => Problem | null,
): SetupChange<Problem> {
  const [busy, setBusy] = useState(false);

  async function attempt(
    write: (ifMatch: string) => Promise<Written>,
    afterwards?: () => Promise<void>,
  ): Promise<ChangeOutcome<Problem>> {
    setBusy(true);
    try {
      await setup.save(write);
      await afterwards?.();
      return { saved: true };
    } catch (error) {
      // A setup changed elsewhere, or published meanwhile: the wizard's frame says so.
      if (isAnsweredBySetup(error)) return { saved: false, problem: null };
      const problem = refusalOf(error);
      if (problem === null) tellProblem(error);
      return { saved: false, problem };
    } finally {
      setBusy(false);
    }
  }

  // A file of the auction on its way is a change of the setup too: of two sent at the same
  // moment the backend can refuse one, so what could start another waits for it.
  return { busy: busy || setup.filesChanging, attempt };
}
