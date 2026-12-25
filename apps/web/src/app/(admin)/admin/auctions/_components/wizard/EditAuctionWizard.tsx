'use client';

import { useMemo } from 'react';
import type { AuctionVM, PolicyItemRQ } from '@oxneer/api/legacy';

import { AuctionWizardProvider, useAuctionSetup } from '../../_context';
import { mapAuctionToWizardState } from '../../_lib/wizard/editWizardMapping';
import type { WizardStepId } from '../../_lib/wizard/steps';
import { AuctionWizard } from './AuctionWizard';

/**
 * The wizard of a saved auction. Its Basics form is filled from the auction as the setup read
 * it: once when it opens, and again when the person reloads and discards what they typed.
 */
export function EditAuctionWizard({ initialStep }: { initialStep: WizardStepId }) {
  const setup = useAuctionSetup();
  const { filledFrom } = setup;

  const opened = useMemo(() => {
    // The Basics form's values are still read through the old wizard's mapping.
    const policies = (filledFrom.policies ?? []) as unknown as PolicyItemRQ[];
    const snapshot = mapAuctionToWizardState(filledFrom as unknown as AuctionVM, policies);
    return {
      basics: snapshot.state.basics,
      unit: { rawType: snapshot.rawUnitType, supported: snapshot.unitSupported },
    };
  }, [filledFrom]);

  return (
    <AuctionWizardProvider initialStep={initialStep}>
      {/* Keyed by the fill, so a discarding reload starts every screen's form from the saved
          values. The frame around them stays: the person is on the screen they were on. */}
      <AuctionWizard key={setup.fill} basics={opened.basics} unit={opened.unit} />
    </AuctionWizardProvider>
  );
}
