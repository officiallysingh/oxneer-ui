'use client';

import { useEffect, useRef } from 'react';
import {
  Activity,
  CalendarDays,
  Eye,
  History,
  Package,
  ReceiptText,
  ShieldCheck,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { TabsList, TabsTrigger } from '@oxneer/ui';

import type { ViewTab } from '../_lib/stage';

interface TabLook {
  label: string;
  /** The word a phone has room for. */
  shortLabel: string;
  icon: LucideIcon;
}

export const TAB_LOOK: Record<ViewTab, TabLook> = {
  overview: { label: 'Overview', shortLabel: 'Overview', icon: Eye },
  item: { label: 'Item and price', shortLabel: 'Item', icon: Package },
  rules: { label: 'Rules', shortLabel: 'Rules', icon: ShieldCheck },
  steps: { label: 'Dates and steps', shortLabel: 'Steps', icon: CalendarDays },
  people: { label: 'Participants', shortLabel: 'People', icon: Users },
  live: { label: 'Live', shortLabel: 'Live', icon: Activity },
  result: { label: 'Result', shortLabel: 'Result', icon: Trophy },
  ledger: { label: 'Ledger', shortLabel: 'Ledger', icon: ReceiptText },
  history: { label: 'History', shortLabel: 'History', icon: History },
};

interface AuctionViewTabsProps {
  /** The tabs the view offers now, in their order. */
  tabs: readonly ViewTab[];
  active: ViewTab;
}

/**
 * Underlined section tabs along the bottom of the header card. They scroll sideways on a phone
 * instead of wrapping.
 */
export function AuctionViewTabs({ tabs, active }: AuctionViewTabsProps) {
  const listRef = useRef<HTMLDivElement>(null);

  // On a phone the strip scrolls sideways; keep the open tab in view.
  useEffect(() => {
    const trigger = listRef.current?.querySelector<HTMLElement>('[data-state="active"]');
    trigger?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active]);

  return (
    <TabsList
      ref={listRef}
      aria-label="Parts of the auction"
      className="-mx-4 flex h-auto justify-start gap-1 overflow-x-auto rounded-none border-t border-border bg-transparent p-0 px-2 sm:-mx-6 sm:px-4"
    >
      {tabs.map((tab) => {
        const { label, shortLabel, icon: Icon } = TAB_LOOK[tab];
        return (
          <TabsTrigger
            key={tab}
            value={tab}
            className="group -mb-px min-h-11 shrink-0 gap-2 rounded-none border-b-2 border-transparent px-3 text-sm font-semibold text-muted-foreground hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
          >
            <Icon className="h-4 w-4" aria-hidden />
            <span className="sm:hidden">{shortLabel}</span>
            <span className="hidden sm:inline">{label}</span>
          </TabsTrigger>
        );
      })}
    </TabsList>
  );
}
