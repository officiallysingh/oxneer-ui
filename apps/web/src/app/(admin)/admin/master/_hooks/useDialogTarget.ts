'use client';

import { useState } from 'react';

/**
 * What a dialog is open for. Closing keeps the target, so that the dialog still shows it while
 * it fades; `opening` counts the openings, as a key for a form that begins anew each time.
 */
export function useDialogTarget<Target>() {
  const [state, setState] = useState<{ target: Target | null; isOpen: boolean; opening: number }>({
    target: null,
    isOpen: false,
    opening: 0,
  });

  return {
    ...state,
    open: (target: Target) =>
      setState((before) => ({ target, isOpen: true, opening: before.opening + 1 })),
    close: () => setState((before) => ({ ...before, isOpen: false })),
  };
}

export type DialogTarget<Target> = ReturnType<typeof useDialogTarget<Target>>;
