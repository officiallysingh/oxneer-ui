'use client';

import type { Auction, Versioned } from '@oxneer/api';
import { createContext, useContext, type ReactNode } from 'react';

import { useOpenedAuctionSetup, type AuctionSetup } from '../_hooks/useAuctionSetup';

export type { AuctionSetup };

/** `undefined` outside any provider; `null` inside the wizard of an auction that is not created yet. */
const AuctionSetupContext = createContext<AuctionSetup | null | undefined>(undefined);

/** Holds the setup of an auction that exists, for every screen of its wizard. */
export function AuctionSetupProvider({
  opened,
  children,
}: {
  /** The auction as the page read it. The wizard's version starts from it. */
  opened: Versioned<Auction>;
  children: ReactNode;
}) {
  const setup = useOpenedAuctionSetup(opened);
  return <AuctionSetupContext value={setup}>{children}</AuctionSetupContext>;
}

/** The wizard of a new auction: until its Basics screen is saved there is no setup to hold. */
export function NewAuctionSetupProvider({ children }: { children: ReactNode }) {
  return <AuctionSetupContext value={null}>{children}</AuctionSetupContext>;
}

/** The setup, or null while the auction is not created yet. For the wizard's frame, which shows both. */
export function useAuctionSetupIfCreated(): AuctionSetup | null {
  const setup = useContext(AuctionSetupContext);
  if (setup === undefined) {
    throw new Error(
      'useAuctionSetupIfCreated must be used inside AuctionSetupProvider or NewAuctionSetupProvider',
    );
  }
  return setup;
}

/** The setup of the auction. For what only exists once the auction does: its screens' saves. */
export function useAuctionSetup(): AuctionSetup {
  const setup = useAuctionSetupIfCreated();
  if (!setup) throw new Error('useAuctionSetup needs an auction that is created');
  return setup;
}
