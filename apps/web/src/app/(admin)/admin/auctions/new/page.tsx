'use client';

import { useState } from 'react';

import { AuctionWizard } from '../_components/wizard/AuctionWizard';
import { AuctionWizardProvider, NewAuctionSetupProvider } from '../_context';
import { createInitialWizardState } from '../_lib/wizard/types';

export default function NewAuctionPage() {
  // Built once per visit: what a new auction's Basics screen starts from.
  const [basics] = useState(() => createInitialWizardState().basics);

  return (
    <NewAuctionSetupProvider>
      <AuctionWizardProvider>
        <AuctionWizard basics={basics} />
      </AuctionWizardProvider>
    </NewAuctionSetupProvider>
  );
}
