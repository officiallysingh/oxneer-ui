'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from '@oxneer/ui';

import { ROUTES } from '@/lib/routes';

// Not from the folder's index: it also exports the wizard's own context, which imports this hook.
import { useAuctionSetupIfCreated } from '../_context/AuctionSetupContext';
import { SETUP_STEPS, isSetupStep } from '../_lib/wizard/steps';
import { revealOpenEditor } from './useOpenEditor';
import type { InviteStats } from '../_lib/wizard/types';

const AUCTIONS = `${ROUTES.admin}/auctions`;

/**
 * Every setup screen keeps its own form and saves itself: it tells the wizard how, and the
 * footer's "Save & continue" asks it.
 */
export interface SelfSavingScreen {
  /** Checks and saves what the screen holds. Answers whether the wizard may go on. */
  save: () => Promise<boolean>;
}

/**
 * The wizard's frame: which screen is open, the way to another, what is being saved and what
 * is not saved yet. It holds nothing of the auction: the screens keep their own forms, and what
 * the frame shows of the auction it reads from the setup.
 */
export function useWizardFrame({ initialStep = 1 }: { initialStep?: number } = {}) {
  const router = useRouter();
  // Null while the auction is not created yet: the first save of Basics creates it.
  const setup = useAuctionSetupIfCreated();
  const auctionId = setup?.auctionId ?? null;
  const published = setup?.frozen ?? false;

  const [step, setStep] = useState(initialStep);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [inviteStats, setInviteStats] = useState<InviteStats | null>(null);

  const selfSavingScreens = useRef(new Map<number, SelfSavingScreen>());
  const [unsavedScreens, setUnsavedScreens] = useState<ReadonlySet<number>>(new Set());
  /** A screen tells how it is saved; `null` when it is gone. */
  const registerScreen = useCallback((target: number, screen: SelfSavingScreen | null) => {
    if (screen) selfSavingScreens.current.set(target, screen);
    else selfSavingScreens.current.delete(target);
  }, []);
  /** A screen tells whether it holds something that is not saved. */
  const setScreenUnsaved = useCallback((target: number, unsaved: boolean) => {
    setUnsavedScreens((before) => {
      if (before.has(target) === unsaved) return before;
      const after = new Set(before);
      if (unsaved) after.add(target);
      else after.delete(target);
      return after;
    });
  }, []);

  // Editors open in a row of the screen (a saved rule, a saved policy, a step): each holds what
  // is typed in it itself, and that is gone when the screen is left.
  const [openEditors, setOpenEditors] = useState(0);
  /** An editor tells that it is open. Answers how it tells that it has closed. */
  const holdEditorOpen = useCallback(() => {
    setOpenEditors((count) => count + 1);
    return () => setOpenEditors((count) => count - 1);
  }, []);
  const waitsForOpenEditor = () => {
    if (openEditors === 0) return false;
    toast.info('Save or cancel what you are editing first.');
    revealOpenEditor();
    return true;
  };

  /**
   * Edits not yet sent to the server. A frozen setup's screens take none, but what it still
   * lets change is changed in an editor, and an open one counts.
   */
  const hasUnsavedChanges = openEditors > 0 || (!published && unsavedScreens.size > 0);
  const unsavedSteps: ReadonlySet<number> = published
    ? new Set()
    : new Set(SETUP_STEPS.filter((id) => unsavedScreens.has(id)));

  // Warn before the tab closes or reloads with edits that would be lost.
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Older browsers need returnValue set to show the prompt.
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedChanges]);

  /** From the publishing on the setup is frozen: its screens are read-only. */
  const locked = published && isSetupStep(step);

  /**
   * An upload or a delete of one of the auction's files counts as a change of the setup, and of
   * two changes sent at the same moment the backend can refuse one. So nothing is saved, and
   * the screen with the files is not left, until the file is through.
   */
  const filesChanging = setup?.filesChanging ?? false;
  const waitsForFiles = () => {
    if (!filesChanging) return false;
    toast.info('Wait until the files are uploaded or deleted.');
    return true;
  };

  const goToStep = (target: number) => {
    if (waitsForFiles() || waitsForOpenEditor()) return;
    // Everything after Basics is saved on the auction, which its first save creates.
    if (target >= 2 && target <= 6 && !auctionId) {
      toast.error('Finish Basics and unit before opening this step.');
      return;
    }
    setStep(target);
  };

  /** Saves the open setup screen, then opens the next one. */
  const goNext = async () => {
    if (waitsForFiles()) return;
    const next = step + 1;
    const screen = selfSavingScreens.current.get(step);
    if (!isSetupStep(step) || locked || !screen) {
      goToStep(next);
      return;
    }
    setSaving(true);
    // The screen shows what is wrong itself, at its fields.
    const saved = await screen.save().finally(() => setSaving(false));
    if (!saved) return;
    setSavedAt(new Date());
    goToStep(next);
  };

  const goBack = () => goToStep(Math.max(1, step - 1));
  const exit = () => router.push(AUCTIONS);
  const finish = () => router.push(auctionId ? `${AUCTIONS}/${auctionId}/view` : AUCTIONS);

  return {
    auctionId,
    step,
    published,
    locked,
    savedAt,
    // The footer's buttons wait for a file as they wait for a save.
    busy: saving ? ('step' as const) : filesChanging ? ('files' as const) : null,
    inviteStats,
    // React state setters are stable, so children can list them as effect deps.
    setInviteStats,
    hasUnsavedChanges,
    unsavedSteps,
    holdEditorOpen,
    registerScreen,
    setScreenUnsaved,
    goToStep,
    goNext,
    goBack,
    exit,
    finish,
  };
}

export type WizardFrame = ReturnType<typeof useWizardFrame>;
