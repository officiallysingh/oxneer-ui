'use client';

import { useEffect, useRef } from 'react';

/**
 * Puts the cursor somewhere when a step of a screen is shown again after another took its
 * place: the button that was pressed is gone with its step, and the cursor would be nowhere.
 * Not when the step is shown first: a page that opens does not take the cursor.
 */
export function useFocusWhenBack(isShown: boolean, focus: () => void): void {
  const wasShown = useRef(isShown);

  useEffect(() => {
    if (isShown && !wasShown.current) focus();
    wasShown.current = isShown;
  }, [isShown, focus]);
}
