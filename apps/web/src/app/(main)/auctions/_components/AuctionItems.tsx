import { Package } from 'lucide-react';
import { isKind, pictureAddressOfListing, type Auction } from '@oxneer/api';

import { itemsOfUnit } from '@/components/common/auction/auction-unit';
import { Picture } from '@/components/common/files/Picture';

/**
 * What the auction offers: the item of its unit, or the items of a bundle, which go to one
 * winner together. Each with the picture of its listing, its text and how many of it.
 */
export function AuctionItems({ auction }: { auction: Auction }) {
  const unit = auction.unit;
  const items = itemsOfUnit(unit);
  if (!unit || items.length === 0) return null;

  const isBundle = isKind(unit, 'BUNDLE');

  return (
    <section data-slot="auction-items" aria-labelledby="auction-items">
      <h2 id="auction-items" className="font-display text-xl font-semibold text-foreground">
        What is on offer
      </h2>
      {isBundle && (
        <p className="mt-1 text-sm text-muted-foreground">
          {unit.name}: {items.length} items, offered together. One winner takes them all.
        </p>
      )}
      <ul className="mt-4 space-y-3">
        {items.map((item) => (
          <li
            key={item.id}
            data-slot="auction-item"
            className="flex gap-4 rounded-lg border border-border bg-card p-4"
          >
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted/30">
              <Picture
                address={pictureAddressOfListing(item.id)}
                alt=""
                fallback={<Package className="h-6 w-6 text-muted-foreground" aria-hidden />}
                className="h-full w-full"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-medium text-foreground">{item.name}</p>
              {item.description && (
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              )}
              <p className="mt-1 text-sm text-muted-foreground">
                Quantity: <span className="tabular-nums text-foreground">{item.quantity}</span>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
