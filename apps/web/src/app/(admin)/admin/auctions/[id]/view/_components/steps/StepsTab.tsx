'use client';

import type { Auction } from '@oxneer/api';

import { useSetupTab } from '../../_hooks/useSetupTab';
import { SetupTabFrame } from '../setup/SetupTabFrame';

/**
 * What happens when, and what people have to do: the dates, the steps before the auction with
 * until when people can enter, and the winner's steps after it. Every sentence is the platform's.
 */
export function StepsTab({ auction }: { auction: Auction }) {
  const setup = useSetupTab(auction, 'steps');

  return (
    <SetupTabFrame
      slot="steps-tab"
      setup={setup}
      nothingYet="This auction has no dates and no steps yet."
    />
  );
}
