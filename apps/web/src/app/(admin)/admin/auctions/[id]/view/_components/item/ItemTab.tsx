'use client';

import type { Auction } from '@oxneer/api';

import { useSetupTab } from '../../_hooks/useSetupTab';
import { SetupTabFrame } from '../setup/SetupTabFrame';
import { AboutCard } from './AboutCard';
import { ItemCard } from './ItemCard';

/**
 * What the auction is about and at what price: its item with every listing in it, how it is
 * described and filed, and the platform's sentences for the basics and the reserve price.
 */
export function ItemTab({ auction }: { auction: Auction }) {
  const setup = useSetupTab(auction, 'item');

  return (
    <SetupTabFrame
      slot="item-tab"
      setup={setup}
      nothingYet=""
      lead={
        <>
          <ItemCard auction={auction} />
          <AboutCard auction={auction} />
        </>
      }
    />
  );
}
