'use client';

import { Tabs, TabsList, TabsTrigger } from '@oxneer/ui';

import { TabCount } from '@/components/common/admin/TabCount';

import type { StockCounts } from '../../_hooks/useListingsList';
import { STOCK_TABS, type StockTabId } from '../../_lib/listings-filters';

interface ListingsStockTabsProps {
  value: StockTabId;
  counts: StockCounts;
  onChange: (tab: StockTabId) => void;
}

/** Every listing, or those with or without stock no auction holds, each with its total. */
export function ListingsStockTabs({ value, counts, onChange }: ListingsStockTabsProps) {
  return (
    <Tabs value={value} onValueChange={(tab) => onChange(tab as StockTabId)}>
      <div className="-mx-1 overflow-x-auto px-1">
        <TabsList className="h-10">
          {STOCK_TABS.map((tab) => (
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
