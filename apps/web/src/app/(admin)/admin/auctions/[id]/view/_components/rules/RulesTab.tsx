'use client';

import type { Auction } from '@oxneer/api';

import { useSetupTab } from '../../_hooks/useSetupTab';
import { SetupTabFrame } from '../setup/SetupTabFrame';

/**
 * The rules that apply by themselves: how offers are made and what participants see of each
 * other, the price rule policies, the soft close, the minimum of participants, who wins and how
 * the award is confirmed. Every sentence is the platform's.
 */
export function RulesTab({ auction }: { auction: Auction }) {
  const setup = useSetupTab(auction, 'rules');

  return (
    <SetupTabFrame
      slot="rules-tab"
      setup={setup}
      nothingYet="No rule is set for this auction yet."
    />
  );
}
