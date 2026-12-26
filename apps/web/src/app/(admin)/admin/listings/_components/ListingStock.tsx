import type { ListingStock as Stock } from '@oxneer/api';
import { cn } from '@oxneer/ui';

import { Pill } from '@/components/common/admin/Pill';

import { USED_BY_PUBLISHED_AUCTION } from '../_lib/listing-actions';
import { heldLine } from '../_lib/stock';

/** What is free of a listing's stock and, under it, what auctions hold. */
export function StockSummary({ stock }: { stock: Stock }) {
  const held = heldLine(stock);

  return (
    <div className="text-sm">
      <span
        className={cn(
          'font-semibold tabular-nums',
          stock.available > 0 ? 'text-foreground' : 'text-muted-foreground',
        )}
      >
        {stock.available}
      </span>{' '}
      <span className="text-muted-foreground">available</span>
      {held && <div className="text-[13px] tabular-nums text-muted-foreground">{held}</div>}
    </div>
  );
}

/** Marks a listing that is read-only for good. */
export function UsedByAuctionPill() {
  return <Pill tone="muted">{USED_BY_PUBLISHED_AUCTION}</Pill>;
}
