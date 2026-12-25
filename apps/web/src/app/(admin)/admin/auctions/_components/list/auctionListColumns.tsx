'use client';

import type { ColumnDef } from '@tanstack/react-table';
import type { Auction } from '@oxneer/api';
import { auctionTitle, type AttentionByAuction } from '../../_lib/auction-display';
import { TITLE_COLUMN } from '../../_lib/auctions-list';
import type { AuctionRowHandlers } from './AuctionActionsMenu';
import { AuctionRowActions } from './AuctionRowActions';
import {
  AuctionIdentity,
  AuctionPriceCell,
  AuctionProtocolTags,
  AuctionScheduleCell,
  AuctionStatusCell,
} from './AuctionListCells';

/**
 * The title's header sorts, the only order the backend offers besides its own (the latest start
 * first). `attention` is what waits on each auction, for the mark in its status cell.
 */
export function buildAuctionListColumns(
  handlers: AuctionRowHandlers,
  attention: AttentionByAuction,
): ColumnDef<Auction>[] {
  return [
    {
      id: TITLE_COLUMN,
      accessorFn: (auction) => auctionTitle(auction),
      header: 'Auction',
      size: 300,
      enableSorting: true,
      cell: ({ row }) => <AuctionIdentity auction={row.original} />,
    },
    {
      id: 'status',
      header: 'Status',
      size: 150,
      enableSorting: false,
      cell: ({ row }) => <AuctionStatusCell auction={row.original} attention={attention} />,
    },
    {
      id: 'schedule',
      header: 'Starts',
      size: 150,
      enableSorting: false,
      cell: ({ row }) => <AuctionScheduleCell auction={row.original} />,
    },
    {
      id: 'price',
      header: () => <span className="block whitespace-nowrap text-right">Opening price</span>,
      size: 150,
      enableSorting: false,
      cell: ({ row }) => (
        <div className="text-right">
          <AuctionPriceCell auction={row.original} />
        </div>
      ),
    },
    {
      id: 'protocol',
      header: 'Access',
      size: 190,
      enableSorting: false,
      cell: ({ row }) => <AuctionProtocolTags auction={row.original} />,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      size: 92,
      enableSorting: false,
      cell: ({ row }) => <AuctionRowActions auction={row.original} handlers={handlers} />,
    },
  ];
}
