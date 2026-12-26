/** What an auction sells or buys: its unit, as the "Item and price" tab shows it. */
import { labelOf, type Auction } from '@oxneer/api';

export interface UnitItem {
  /** The listing the item is: its picture and its own page go by this id. */
  listingId: string;
  name: string;
  description: string | null;
  quantity: number;
}

export interface UnitFacts {
  /** "Single Item (Atomic)" or "Bundle", in the backend's words. */
  kind: string;
  name: string;
  /** In the auction's currency. One price for the whole unit: a bundle is all or nothing. */
  openingPrice: number | null;
  items: UnitItem[];
}

/** The unit of an auction read with it. Null where the read left it out. */
export function unitFactsOf(auction: Pick<Auction, 'unit'>): UnitFacts | null {
  const { unit } = auction;
  if (!unit) return null;

  const items = 'items' in unit ? unit.items : 'item' in unit ? [unit.item] : [];
  return {
    kind: labelOf(unit.type),
    name: unit.name,
    openingPrice: unit.openingPrice ?? null,
    items: items.map((item) => ({
      listingId: item.id,
      name: item.name,
      description: item.description ?? null,
      quantity: item.quantity,
    })),
  };
}
