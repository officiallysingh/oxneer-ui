import { Hammer } from 'lucide-react';

import { ListEmptyState } from '@/components/common/admin/ListEmptyState';

import type { ViewTab } from '../_lib/stage';
import { TAB_LOOK } from './AuctionViewTabs';

/**
 * Stands in a tab whose content is not rebuilt on the current API yet. Each task of track 30
 * replaces one; the file goes with the last.
 */
export function TabToCome({ tab }: { tab: ViewTab }) {
  return (
    <div data-slot="tab-to-come" className="border border-border bg-card">
      <ListEmptyState
        icon={Hammer}
        title={`“${TAB_LOOK[tab].label}” is being rebuilt`}
        hint="This part of the view is not available yet."
      />
    </div>
  );
}
