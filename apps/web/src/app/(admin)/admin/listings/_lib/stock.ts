/** The stock of a listing, in the screen's words. */
import type { ListingStock } from '@oxneer/api';

export type HeldKind = 'reserved' | 'allocated' | 'settled';

/** What auctions hold of a listing, in the order it moves through them. */
export const HELD_KINDS: readonly { kind: HeldKind; label: string; meaning: string }[] = [
  {
    kind: 'reserved',
    label: 'Reserved',
    meaning: 'Held by auctions, drafts too, until awarded or given back.',
  },
  { kind: 'allocated', label: 'Allocated', meaning: 'Awarded to a winner and not yet settled.' },
  { kind: 'settled', label: 'Settled', meaning: 'Settled by the winner.' },
];

/** How much of the stock auctions hold in one way, over all auctions. */
export function heldOf(stock: ListingStock, kind: HeldKind): number {
  return Object.values(stock[kind]).reduce((sum, quantity) => sum + quantity, 0);
}

/** What the listing was created with: what is free and what auctions hold. */
export function totalOf(stock: ListingStock): number {
  return stock.available + HELD_KINDS.reduce((sum, { kind }) => sum + heldOf(stock, kind), 0);
}

/** "2 reserved · 1 settled", or null when no auction holds anything. */
export function heldLine(stock: ListingStock): string | null {
  const parts = HELD_KINDS.map(({ kind }) => ({ kind, quantity: heldOf(stock, kind) }))
    .filter(({ quantity }) => quantity > 0)
    .map(({ kind, quantity }) => `${quantity} ${kind}`);
  return parts.length > 0 ? parts.join(' · ') : null;
}
