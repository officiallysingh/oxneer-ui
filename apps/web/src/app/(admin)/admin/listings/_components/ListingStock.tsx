import type { ListingStock as Stock } from '@oxneer/api';
import { cn } from '@oxneer/ui';

import { Pill } from '@/components/common/admin/Pill';

import { USED_BY_PUBLISHED_AUCTION } from '../_lib/listing-actions';
import { HELD_KINDS, heldLine, heldOf, totalOf } from '../_lib/stock';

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

/**
 * What is free and what auctions hold, each figure with what it means, and the total the
 * listing was created with.
 */
export function StockFigures({ stock }: { stock: Stock }) {
  return (
    // Four across only where the card itself has the room: beside the details and in a dialog it has not.
    <div className="@container space-y-3">
      <dl className="grid grid-cols-2 gap-3 @2xl:grid-cols-4">
        <StockFigure label="Available" quantity={stock.available} meaning="No auction holds it." />
        {HELD_KINDS.map(({ kind, label, meaning }) => (
          <StockFigure key={kind} label={label} quantity={heldOf(stock, kind)} meaning={meaning} />
        ))}
      </dl>
      <p className="text-[13px] text-muted-foreground">
        {totalOf(stock)} in all. The quantity is set when a listing is created and is not changed
        afterwards.
      </p>
    </div>
  );
}

interface StockFigureProps {
  label: string;
  quantity: number;
  meaning: string;
}

function StockFigure({ label, quantity, meaning }: StockFigureProps) {
  return (
    <div className="rounded-lg border border-border px-3 py-2.5">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="font-display text-xl font-semibold tabular-nums text-foreground">
        {quantity}
      </dd>
      <dd className="text-xs text-muted-foreground">{meaning}</dd>
    </div>
  );
}
