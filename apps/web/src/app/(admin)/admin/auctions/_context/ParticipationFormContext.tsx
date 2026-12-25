'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { useFormState } from 'react-hook-form';

import type { AuctionSetup } from '../_hooks/useAuctionSetup';
import { useParticipationForm, type ParticipationForm } from '../_hooks/useParticipationForm';
import { useSelfSavingScreen } from '../_hooks/useSelfSavingScreen';

/** The place of the Participation screen among the wizard's steps. */
const PARTICIPATION_STEP = 4;

const ParticipationFormContext = createContext<ParticipationForm | null>(null);

/**
 * Holds the Participation screen's form for as long as the wizard is open, so that what is
 * typed there stays while another screen is looked at, and tells the wizard how the screen is saved.
 */
export function ParticipationFormProvider({
  setup,
  children,
}: {
  setup: AuctionSetup;
  children: ReactNode;
}) {
  const participation = useParticipationForm(setup);
  const { isDirty } = useFormState({ control: participation.form.control });
  useSelfSavingScreen(PARTICIPATION_STEP, participation.save, isDirty);

  return <ParticipationFormContext value={participation}>{children}</ParticipationFormContext>;
}

/** The Participation screen's form, for the screen and its rows. */
export function useParticipationScreen(): ParticipationForm {
  const participation = useContext(ParticipationFormContext);
  if (!participation) {
    throw new Error('useParticipationScreen must be used inside ParticipationFormProvider');
  }
  return participation;
}
