'use client';

/**
 * One change of a saved setup made on its own, through the wizard's frame: the write takes the
 * auction's version, and its answer is the setup's next one. Shared by what is changed one at a
 * time on a screen: a price rule, the sealed offer policy.
 */
import type { Written } from '@oxneer/api';
import { useState } from 'react';

import { tellProblem } from '@/lib/forms/show-problem';

import { isAnsweredBySetup, type AuctionSetup } from './useAuctionSetup';

/** How a change ended. A refusal about what was changed comes back in the backend's sentence. */
export type ChangeOutcome =
  | { saved: true }
  /** `problem` is null when the refusal was told elsewhere: by the wizard's frame, or as a toast. */
  | { saved: false; problem: string | null };

export interface SetupChange {
  /** A change is on its way: what could start another one waits. */
  busy: boolean;
  /** Makes the write; `afterwards` runs once it is saved, before the change counts as done. */
  attempt: (
    write: (ifMatch: string) => Promise<Written>,
    afterwards?: () => Promise<void>,
  ) => Promise<ChangeOutcome>;
}

/** `refusalOf` reads the refusals that are about the thing changed, to be said beside it. */
export function useSetupChange(
  setup: AuctionSetup,
  refusalOf: (error: unknown) => string | null,
): SetupChange {
  const [busy, setBusy] = useState(false);

  async function attempt(
    write: (ifMatch: string) => Promise<Written>,
    afterwards?: () => Promise<void>,
  ): Promise<ChangeOutcome> {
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

  return { busy, attempt };
}
