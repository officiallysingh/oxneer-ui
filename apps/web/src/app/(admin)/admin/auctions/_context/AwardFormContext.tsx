'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { useFormState } from 'react-hook-form';

import type { AuctionSetup } from '../_hooks/useAuctionSetup';
import { useAwardForm, type AwardForm } from '../_hooks/useAwardForm';
import { useSelfSavingScreen } from '../_hooks/useSelfSavingScreen';

/** The place of the Award screen among the wizard's steps. */
const AWARD_STEP = 5;

const AwardFormContext = createContext<AwardForm | null>(null);

/**
 * Holds the Award screen's form for as long as the wizard is open, so that what is typed there
 * stays while another screen is looked at, and tells the wizard how the screen is saved.
 */
export function AwardFormProvider({
  setup,
  children,
}: {
  setup: AuctionSetup;
  children: ReactNode;
}) {
  const award = useAwardForm(setup);
  const { isDirty } = useFormState({ control: award.form.control });
  useSelfSavingScreen(AWARD_STEP, award.save, isDirty);

  return <AwardFormContext value={award}>{children}</AwardFormContext>;
}

/** The Award screen's form, for the screen and its rows. */
export function useAwardScreen(): AwardForm {
  const award = useContext(AwardFormContext);
  if (!award) throw new Error('useAwardScreen must be used inside AwardFormProvider');
  return award;
}
