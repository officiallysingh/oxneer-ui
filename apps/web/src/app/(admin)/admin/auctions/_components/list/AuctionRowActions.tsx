'use client';

import { Pencil } from 'lucide-react';
import type { Auction } from '@oxneer/api';
import { Button } from '@oxneer/ui';

import Tip from '@/components/common/admin/Tip';

import { useAuctionActionStates } from '../../_hooks/useAuctionActionStates';
import { isOffered } from '../../_lib/auction-actions';
import { auctionTitle } from '../../_lib/auction-display';
import { AuctionActionsMenu, type AuctionRowHandlers } from './AuctionActionsMenu';

interface AuctionRowActionsProps {
  auction: Auction;
  handlers: AuctionRowHandlers;
}

/** The last cell of a row: the way into the setup while it can be changed, and the menu. */
export function AuctionRowActions({ auction, handlers }: AuctionRowActionsProps) {
  const states = useAuctionActionStates(auction);

  return (
    <div className="flex justify-end gap-0.5">
      {isOffered(states, 'edit') && (
        <Tip label="Edit setup">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-muted-foreground hover:text-foreground"
            onClick={() => handlers.onEdit(auction)}
            aria-label={`Edit ${auctionTitle(auction)}`}
          >
            <Pencil />
          </Button>
        </Tip>
      )}
      <AuctionActionsMenu auction={auction} handlers={handlers} />
    </div>
  );
}
