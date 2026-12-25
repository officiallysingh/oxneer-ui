'use client';

import { useState } from 'react';

import type { ChangeOutcome } from './useSetupChange';

/**
 * What every row of a saved policy keeps of itself, whichever policy it is: whether its editor
 * is open, whether the question before a removal is asked, and what a refused removal said.
 * The row's editor closes once its change is saved; a refused one stays open with its problem.
 */
export function useSavedPolicyRow(removePolicy: (id: string) => Promise<ChangeOutcome>) {
  const [isEditing, setIsEditing] = useState(false);
  const [isAskingToRemove, setIsAskingToRemove] = useState(false);
  const [removeProblem, setRemoveProblem] = useState<string | null>(null);

  async function closeWhenSaved(change: Promise<ChangeOutcome>): Promise<ChangeOutcome> {
    const outcome = await change;
    if (outcome.saved) setIsEditing(false);
    return outcome;
  }

  async function remove(id: string): Promise<void> {
    setIsAskingToRemove(false);
    setRemoveProblem(null);
    const outcome = await removePolicy(id);
    if (!outcome.saved) setRemoveProblem(outcome.problem);
  }

  return {
    isEditing,
    setIsEditing,
    isAskingToRemove,
    setIsAskingToRemove,
    removeProblem,
    closeWhenSaved,
    remove,
  };
}
