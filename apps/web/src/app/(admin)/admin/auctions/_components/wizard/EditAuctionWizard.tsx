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
    // Keyed by the fill, so a discarding reload starts every screen from the saved values.
    <AuctionWizardProvider key={setup.fill} initialStep={initialStep}>
      <AuctionWizard basics={opened.basics} unit={opened.unit} />
    </AuctionWizardProvider>
  );
}
