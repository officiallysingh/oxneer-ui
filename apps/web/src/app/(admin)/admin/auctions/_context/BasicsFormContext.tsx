'use client';

import { createContext, useContext, type ReactNode } from 'react';

import { useBasicsForm, type BasicsForm, type BasicsFormOptions } from '../_hooks/useBasicsForm';
import { useSelfSavingScreen } from '../_hooks/useSelfSavingScreen';
import { useAuctionSetupIfCreated } from './AuctionSetupContext';

/** The place of the Basics screen among the wizard's steps. */
const BASICS_STEP = 1;

const BasicsFormContext = createContext<BasicsForm | null>(null);

/**
 * Holds the Basics screen's form for as long as the wizard is open, so that what is typed there
 * stays while another screen is looked at, and tells the wizard how the screen is saved. A new
 * auction has this form alone: its first save creates the auction.
 */
export function BasicsFormProvider({
  initial,
  unit,
  children,
}: Pick<BasicsFormOptions, 'initial' | 'unit'> & { children: ReactNode }) {
  const setup = useAuctionSetupIfCreated();
  const basics = useBasicsForm({ initial, setup, unit });
  useSelfSavingScreen(BASICS_STEP, basics.save, basics.unsaved);

  return <BasicsFormContext value={basics}>{children}</BasicsFormContext>;
}

/** The Basics screen's form, for the screen and the frame's notices about it. */
export function useBasicsScreen(): BasicsForm {
  const basics = useContext(BasicsFormContext);
  if (!basics) {
    throw new Error('useBasicsScreen must be used inside BasicsFormProvider');
  }
  return basics;
}
