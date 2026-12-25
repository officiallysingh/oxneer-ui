'use client';

import { useEffect, useRef } from 'react';

import { useAuctionWizard } from '../_context/AuctionWizardContext';

/**
 * Tells the wizard how a screen with its own form is saved and whether it holds something
 * unsaved: the footer's "Save & continue" and "Save draft" ask it.
 */
export function useSelfSavingScreen(
  step: number,
  save: () => Promise<boolean>,
  unsaved: boolean,
): void {
  const { registerScreen, setScreenUnsaved } = useAuctionWizard();

  // The wizard keeps one way to save the screen; it always runs the latest.
  const latestSave = useRef(save);
  useEffect(() => {
    latestSave.current = save;
  });
  useEffect(() => {
    registerScreen(step, { save: () => latestSave.current() });
    return () => registerScreen(step, null);
  }, [registerScreen, step]);

  useEffect(() => {
    setScreenUnsaved(step, unsaved);
    return () => setScreenUnsaved(step, false);
  }, [setScreenUnsaved, step, unsaved]);
}
