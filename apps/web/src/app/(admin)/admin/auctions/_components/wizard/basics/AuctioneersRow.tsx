'use client';

import type { ComponentProps } from 'react';

import { WizardRow } from '../ui/wizard-ui';
import { AuctioneersPicker } from './AuctioneersPicker';

/** The Basics screen's row for who is told of what waits in the auction. */
export function AuctioneersRow(props: ComponentProps<typeof AuctioneersPicker>) {
  return (
    <WizardRow
      label="Who is told"
      description="The people this auction emails: about a step to confirm, an award to decide, refunds that wait, and how it ended. They can't be changed once it is published."
    >
      <AuctioneersPicker {...props} />
    </WizardRow>
  );
}
