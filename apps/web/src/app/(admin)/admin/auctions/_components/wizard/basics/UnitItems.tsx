'use client';

import { useState } from 'react';
import { Package, Trash2 } from 'lucide-react';
import type { AuctionListing, AuctionUnit } from '@oxneer/api';
import { Button, cn } from '@oxneer/ui';

import { ListingViewDialog } from '../../../../listings/_components/ListingViewDialog';
import { useAuctionSetupIfCreated } from '../../../_context';
import { useUnitStock } from '../../../_hooks/useUnitStock';
import type { SelectedListing } from '../../../_lib/wizard/types';
import { mostOf, pickedListingOf, quantityHeldOf, quantityOf } from '../../../_lib/wizard/unit';
import { inputClass } from '../ui/wizard-ui';
import { ListingPicker } from './ListingPicker';

const ROW = 'grid grid-cols-[24px_minmax(0,1fr)_92px_28px] items-center gap-2 px-3';

/**
 * The listings of the unit: searched in the catalogue, each with how many of it the unit holds.
 * The quantity is reserved from the listing's stock when the screen is saved; the most a unit
 * can take is what is free and what its saved unit holds already.
 */
export function UnitItems({
  items,
  single,
  onChange,
  onFirstPick,
  error,
}: {
  items: SelectedListing[];
  /** A single unit holds one listing. */
  single: boolean;
  onChange: (items: SelectedListing[]) => void;
  /** The first listing was picked: its name is the unit's to begin with. */
  onFirstPick: (name: string) => void;
  /** Why the listings can't be saved: the screen's own check, or the backend's sentence. */
  error?: string;
}) {
  const [viewedListingId, setViewedListingId] = useState<string | null>(null);
  const savedUnit = useAuctionSetupIfCreated()?.auction.unit as AuctionUnit | null | undefined;
  const stock = useUnitStock(items.map((item) => item.id));

  const add = (listing: AuctionListing) => {
    const picked = pickedListingOf(listing);
    if (!picked) return;
    if (items.length === 0) onFirstPick(picked.name);
    onChange(single ? [picked] : [...items, picked]);
  };
  const setQuantity = (id: string, quantity: string) =>
    onChange(items.map((item) => (item.id === id ? { ...item, quantity } : item)));
  const remove = (id: string) => onChange(items.filter((item) => item.id !== id));

  return (
    <div className="space-y-2">
      <ListingPicker selectedIds={items.map((item) => item.id)} single={single} onAdd={add} />

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border px-4 py-6 text-center">
          <Package className="h-7 w-7 text-muted-foreground/40" aria-hidden />
          <p className="text-xs text-muted-foreground">No listing added yet.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-md border border-border">
          <div
            aria-hidden
            className={cn(
              ROW,
              'border-b border-border bg-muted/40 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground',
            )}
          >
            <span>#</span>
            <span>Listing</span>
            <span>Quantity</span>
            <span />
          </div>
          <ul aria-label="Listings of the unit" className="divide-y divide-border/60">
            {items.map((item, index) => (
              <UnitItemRow
                key={item.id}
                position={index + 1}
                item={item}
                most={mostOf(stock.freeOf(item.id), quantityHeldOf(savedUnit, item.id))}
                onQuantity={(quantity) => setQuantity(item.id, quantity)}
                onRemove={() => remove(item.id)}
                onView={() => setViewedListingId(item.id)}
              />
            ))}
          </ul>
        </div>
      )}

      {error && (
        <p role="alert" className="text-[11px] text-destructive">
          {error}
        </p>
      )}
      {!single && items.length > 1 && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-[11px] text-muted-foreground hover:text-destructive"
          onClick={() => onChange([])}
        >
          <Trash2 className="h-3 w-3" aria-hidden />
          Clear all listings
        </Button>
      )}

      <ListingViewDialog listingId={viewedListingId} onClose={() => setViewedListingId(null)} />
    </div>
  );
}

function UnitItemRow({
  position,
  item,
  most,
  onQuantity,
  onRemove,
  onView,
}: {
  position: number;
  item: SelectedListing;
  /** The most the unit can take of this listing; unknown until its stock is read. */
  most: number | undefined;
  onQuantity: (quantity: string) => void;
  onRemove: () => void;
  onView: () => void;
}) {
  const tooMany = most !== undefined && quantityOf(item) > most;

  return (
    <li data-slot="unit-item" className={cn(ROW, 'py-2')}>
      <span
        aria-hidden
        className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground"
      >
        {position}
      </span>
      <div className="min-w-0">
        <Button
          type="button"
          variant="link"
          className="block h-auto max-w-full truncate p-0 text-left text-xs font-medium text-foreground"
          title={item.name}
          onClick={onView}
        >
          {item.name}
        </Button>
        <p
          className={cn(
            'truncate text-[10px]',
            tooMany ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {most === undefined
            ? (item.description ?? 'Reading the stock…')
            : tooMany
              ? `Only ${most} can be taken`
              : `Up to ${most} can be taken`}
        </p>
      </div>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={most}
        step={1}
        value={item.quantity}
        aria-invalid={tooMany || undefined}
        aria-label={`Quantity of ${item.name}`}
        onChange={(event) => onQuantity(event.target.value)}
        className={cn(inputClass, 'h-7 px-1.5 text-xs tabular-nums')}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-6 w-6 text-muted-foreground hover:text-destructive"
        aria-label={`Remove ${item.name}`}
        onClick={onRemove}
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden />
      </Button>
    </li>
  );
}
