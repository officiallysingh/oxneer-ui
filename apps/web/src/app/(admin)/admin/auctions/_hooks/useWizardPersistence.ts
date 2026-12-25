'use client';

import { useRef } from 'react';
import { auctionsApi } from '@oxneer/api/legacy';
import { createAuction } from '@oxneer/api';
import { api } from '@/lib/api';
import { auctionCreationOf } from '../_lib/wizard/basics';
import type { WizardState } from '../_lib/wizard/types';

export interface PersistenceOptions {
  /** Null until the create flow saves Basics for the first time. */
  initialAuctionId: string | null;
  onCreated?: (id: string) => void;
  /** Changes the saved auction's texts, settings and unit with the wizard's version. */
  updateBasics?: (basics: WizardState['basics']) => Promise<void>;
}

/** The API writes the old wizard still makes: the Basics screen's, and the publish. Every
 *  other screen saves itself. Create and edit share it: the only difference is whether the
 *  auction exists yet. */
export function useWizardPersistence({
  initialAuctionId,
  onCreated,
  updateBasics,
}: PersistenceOptions) {
  const auctionIdRef = useRef(initialAuctionId);

  const requireId = () => {
    if (!auctionIdRef.current) throw new Error('Save Basics and unit first.');
    return auctionIdRef.current;
  };

  /** Creates the draft on first save and updates it afterwards. */
  const persistBasics = async (state: WizardState): Promise<string> => {
    const { basics } = state;
    if (auctionIdRef.current) {
      if (!updateBasics) throw new Error('The auction is not read yet.');
      // Visibilities and the mechanism belong to Offer rules, saved by persistOfferRules.
      await updateBasics(basics);
      return auctionIdRef.current;
    }

    // Step 1 creates the auction with its settings, auctioneers, tags, unit and optional reserve price in one call.
    const creation = auctionCreationOf(basics);
    if (!creation) throw new Error('Add a listing and an opening price first.');

    const { id } = await createAuction(api, creation);
    if (!id) throw new Error('The auction was created, but the answer did not name it.');
    auctionIdRef.current = id;
    onCreated?.(id);
    return id;
  };

  /** Saves what the Basics screen holds, then publishes the auction. */
  const publish = async (state: WizardState) => {
    await persistBasics(state);
    await auctionsApi.publishAuction(requireId());
  };

  return {
    persistBasics,
    publish,
  };
}
