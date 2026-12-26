'use client';

import { useEffect, useRef } from 'react';
import { Tabs, TabsList, TabsTrigger } from '@oxneer/ui';

import { TabCount } from '@/components/common/admin/TabCount';

import { STATUS_TABS, type StatusTabId } from '../../_lib/auctions-filters';
import { scrollLeftShowing } from '../../_lib/strip-scroll';
import type { StatusCounts } from '../../_hooks/useAuctionStatusCounts';

interface AuctionsStatusTabsProps {
  value: StatusTabId;
  counts: StatusCounts;
  onChange: (tab: StatusTabId) => void;
}

/** The status tabs with the total of each; they scroll sideways on a narrow screen. */
export function AuctionsStatusTabs({ value, counts, onChange }: AuctionsStatusTabsProps) {
  const strip = useRef<HTMLDivElement>(null);
  // A count that arrives widens its tab and pushes the ones after it.
  const countsShown = STATUS_TABS.filter((tab) => counts[tab.id] !== undefined).length;

  // The tabs are wider than a phone. The strip is moved to the chosen tab, which the address
  // can name before any tab was pressed: when it is chosen and as the counts come in, not at
  // every later read of them, which would undo the viewer's own scrolling. Only the strip
  // moves, never the page, whatever stands above the tabs.
  useEffect(() => {
    const box = strip.current;
    const chosen = box?.querySelector<HTMLElement>('[data-state="active"]');
    if (!box || !chosen) return;
    box.scrollLeft = scrollLeftShowing(
      box.scrollLeft,
      box.getBoundingClientRect(),
      chosen.getBoundingClientRect(),
    );
  }, [value, countsShown]);

  return (
    <Tabs value={value} onValueChange={(tab) => onChange(tab as StatusTabId)}>
      <div ref={strip} className="-mx-1 overflow-x-auto px-1">
        <TabsList className="h-10">
          {STATUS_TABS.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id} className="group gap-2">
              {tab.label}
              <TabCount n={counts[tab.id]} />
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
    </Tabs>
  );
}
