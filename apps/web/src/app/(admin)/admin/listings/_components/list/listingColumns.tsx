'use client';

import Link from 'next/link';
import type { ColumnDef } from '@tanstack/react-table';
import type { Listing, ListingCategory } from '@oxneer/api';

import { CategoryIcon } from '@/components/common/CategoryIcon';
import type { ActionState } from '@/lib/permissions';

import { listingHref, type ListingAction } from '../../_lib/listing-actions';
import { ListingPicture } from '../ListingPicture';
import { StockSummary, UsedByAuctionPill } from '../ListingStock';
import { ListingTags } from '../ListingTags';
import { ListingRowActions } from './ListingRowActions';

export interface ListingRowHandlers {
  actionsOf: (listing: Listing) => ActionState<ListingAction>[];
  onDelete: (listing: Listing) => void;
}

/** A listing by its picture, its name and the beginning of its description. */
export function ListingIdentity({ listing }: { listing: Listing }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ListingPicture listing={listing} />
      <div className="min-w-0">
        <Link
          href={listingHref.view(listing.id)}
          // The row opens the view too: one press, not two.
          onClick={(event) => event.stopPropagation()}
          className="block break-words font-medium text-foreground hover:underline"
        >
          {listing.name}
        </Link>
        <p className="line-clamp-1 text-[13px] text-muted-foreground">{listing.description}</p>
      </div>
    </div>
  );
}

/** "Mobile" over "Electronics": the sub-category a listing is filed under, and its category. */
export function FiledUnder({ listing }: { listing: Listing }) {
  if (!listing.subCategory) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="min-w-0 text-sm">
      <CategoryName category={listing.subCategory} />
      {listing.category && (
        <div className="text-[13px] text-muted-foreground">{listing.category.name}</div>
      )}
    </div>
  );
}

function CategoryName({ category }: { category: ListingCategory }) {
  return (
    <div className="flex items-center gap-1.5 text-foreground">
      <CategoryIcon
        value={category.icon}
        size={14}
        className="shrink-0 text-muted-foreground"
        fallback={null}
      />
      <span className="break-words">{category.name}</span>
    </div>
  );
}

/** The stock, and the mark of a listing that is read-only for good. */
export function StockAndState({ listing }: { listing: Listing }) {
  return (
    <div className="space-y-1">
      <StockSummary stock={listing.quantity} />
      {!listing.editable && <UsedByAuctionPill />}
    </div>
  );
}

export function buildListingColumns(handlers: ListingRowHandlers): ColumnDef<Listing>[] {
  return [
    {
      id: 'listing',
      size: 440,
      header: 'Listing',
      cell: ({ row }) => <ListingIdentity listing={row.original} />,
    },
    {
      id: 'stock',
      size: 210,
      header: 'Stock',
      cell: ({ row }) => <StockAndState listing={row.original} />,
    },
    {
      id: 'filedUnder',
      size: 220,
      header: 'Sub-category',
      cell: ({ row }) => <FiledUnder listing={row.original} />,
    },
    {
      id: 'tags',
      size: 220,
      header: 'Tags',
      cell: ({ row }) =>
        row.original.tags.length > 0 ? (
          <ListingTags tags={row.original.tags} />
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: 'actions',
      size: 92,
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <ListingRowActions
          listing={row.original}
          actions={handlers.actionsOf(row.original)}
          onDelete={handlers.onDelete}
        />
      ),
    },
  ];
}
