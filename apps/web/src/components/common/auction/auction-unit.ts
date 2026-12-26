/** What an auction offers: its unit, and the listings the unit is made of. */
import { isKind, type Auction } from '@oxneer/api';

type Unit = NonNullable<Auction['unit']>;
type UnitItem = Extract<Unit, { item: unknown }>['item'];

/** The items of a unit: one for a single item or several pieces of it, several for a bundle. */
export function itemsOfUnit(unit: Unit | null | undefined): UnitItem[] {
  if (!unit) return [];
  return isKind(unit, 'BUNDLE') ? unit.items : [unit.item];
}

/**
 * The listing whose picture stands for the auction on a card: the first of its unit. Null when
 * the answer carries no unit.
 */
export function pictureListingIdOf(auction: Pick<Auction, 'unit'>): string | null {
  return itemsOfUnit(auction.unit)[0]?.id ?? null;
}
