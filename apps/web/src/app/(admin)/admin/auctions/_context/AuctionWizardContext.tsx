'use client';

import { createContext, useContext, type ReactNode } from 'react';

import { useWizardFrame, type WizardFrame } from '../_hooks/useWizardFrame';

export type AuctionWizardContextValue = WizardFrame;

const AuctionWizardContext = createContext<AuctionWizardContextValue | null>(null);

/**
 * Owns the wizard's frame for one auction: the open screen, the way to another, what is being
 * saved. The create and the edit route both render it, inside the setup's provider.
 */
export function AuctionWizardProvider({
  initialStep,
  children,
}: {
  /** The screen the wizard opens at. It only seeds the wizard: later it moves by itself. */
  initialStep?: number;
  children: ReactNode;
}) {
  const value = useWizardFrame({ initialStep });
  return <AuctionWizardContext value={value}>{children}</AuctionWizardContext>;
}

export function useAuctionWizard(): AuctionWizardContextValue {
  const value = useContext(AuctionWizardContext);
  if (!value) {
    throw new Error('useAuctionWizard must be used inside AuctionWizardProvider');
  }
  return value;
}
