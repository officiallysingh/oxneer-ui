'use client';

import Link from 'next/link';
import { Package } from 'lucide-react';
import type { Auction } from '@oxneer/api';
import { Button, Skeleton } from '@oxneer/ui';

import { DetailRow } from '@/components/common/admin/SectionCard';
import { Picture } from '@/components/common/files/Picture';
import { Money } from '@/components/common/Money';
import { useSession } from '@/hooks/useSession';
import { P } from '@/lib/permissions';

import { useAuctionUnit } from '../../_hooks/useViewReads';
import { unitFactsOf, type UnitItem } from '../../_lib/item';
import { ViewCard } from '../ViewCard';

/** The item of the auction: a listing with its picture, how many of it, and the way to its page. */
function ItemLine({ item, canOpen }: { item: UnitItem; canOpen: boolean }) {
  return (
    <li data-slot="unit-item" className="flex items-start gap-3 px-4 py-3">
      <span
        aria-hidden
        className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground"
      >
        <Package className="h-5 w-5" />
        {/* The listing's picture lies over the icon once it is there; a listing without one answers none. */}
        <Picture
          address={`/api/v1/listings/${item.listingId}/thumbnail/content`}
          alt=""
          fallback={null}
          className="absolute inset-0 h-full w-full object-cover"
        />
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-sm font-semibold text-foreground [overflow-wrap:anywhere]">
          {item.name}
        </p>
        {item.description && (
          <p className="line-clamp-2 text-[13px] text-muted-foreground">{item.description}</p>
        )}
        <p className="text-[13px] text-muted-foreground">Quantity {item.quantity}</p>
      </div>
      {canOpen && (
        <Link
          href={`/admin/listings/${item.listingId}/view`}
          aria-label={`Open the listing ${item.name}`}
          className="shrink-0 rounded-sm text-[13px] font-medium text-foreground underline decoration-muted-foreground underline-offset-4 outline-hidden hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          Open listing
        </Link>
      )}
    </li>
  );
}

/**
 * What the auction sells or buys: its unit with every listing in it and the price offers open
 * at. Read with the tab; the header's own read leaves the unit out.
 */
export function ItemCard({ auction }: { auction: Auction }) {
  const { viewer } = useSession();
  const read = useAuctionUnit(auction.id);
  const unit = read.data ? unitFactsOf(read.data) : null;

  return (
    <ViewCard
      title="Item"
      icon={Package}
      aside={unit && <span className="text-xs text-muted-foreground">{unit.kind}</span>}
    >
      {read.isPending && (
        <div role="status" aria-label="Reading the item" className="space-y-3 p-4">
          <Skeleton className="h-12" />
          <Skeleton className="h-9" />
        </div>
      )}
      {read.isError && !read.data && (
        <p role="alert" className="px-4 py-3 text-sm text-muted-foreground">
          The item could not be read.
          <Button
            variant="link"
            size="sm"
            className="ml-1 h-auto p-0"
            onClick={() => void read.refetch()}
          >
            Read again
          </Button>
        </p>
      )}
      {read.data && !unit && (
        <p className="px-4 py-3 text-sm text-muted-foreground">No item is chosen yet.</p>
      )}
      {unit && (
        <>
          <ul aria-label="What the auction is about" className="divide-y divide-border/40">
            {unit.items.map((item) => (
              <ItemLine key={item.listingId} item={item} canOpen={viewer.can(P.listings.read)} />
            ))}
          </ul>
          <DetailRow label="Opening price">
            <Money amount={unit.openingPrice} currency={auction.settings.currency} />
          </DetailRow>
          {unit.items.length > 1 && (
            <p className="px-4 py-3 text-xs text-muted-foreground">
              The {unit.items.length} items are offered for together, at one price.
            </p>
          )}
        </>
      )}
    </ViewCard>
  );
}
