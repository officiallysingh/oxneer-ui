/**
 * The unit of an auction as the Basics screen holds it: what is offered (one listing, or several
 * together), how many of each, and the price it opens at. Sent whole and without an id
 * (setup.md, "The unit").
 */
import { nameOf, type AuctionListing, type AuctionUnit, type AuctionUnitInput } from '@oxneer/api';

import type { BasicsState, PickedSubCategory, SelectedListing } from './types';

const UNIT_NAME_MIN = 3;
const UNIT_NAME_MAX = 255;

type UnitOfForm = Pick<BasicsState, 'unitType' | 'unitName' | 'items' | 'openingPrice'>;

/** The name the unit is saved under: what was typed, else the name of its first listing. */
function unitNameOf(basics: UnitOfForm): string {
  return basics.unitName.trim() || (basics.items[0]?.name ?? '');
}

/** How many of a listing the form asks for; anything that is no whole number counts as one. */
export function quantityOf(item: Pick<SelectedListing, 'quantity'>): number {
  const quantity = Number.parseInt(item.quantity, 10);
  return Number.isInteger(quantity) && quantity >= 1 ? quantity : 1;
}

function itemOf(item: SelectedListing) {
  return {
    id: item.id,
    name: item.name,
    ...(item.description ? { description: item.description } : {}),
    quantity: quantityOf(item),
  };
}

/** The unit as a create and an update take it, or null while it has no listing or no price. */
export function unitOf(basics: UnitOfForm): AuctionUnitInput | null {
  const openingPrice = Number.parseFloat(basics.openingPrice);
  const [first] = basics.items;
  if (Number.isNaN(openingPrice) || !first) return null;

  const name = unitNameOf(basics);
  if (basics.unitType === 'SINGLE_UNIT') {
    return { type: 'SINGLE_UNIT', name, item: itemOf(first), openingPrice };
  }
  return { type: 'BUNDLE', name, items: basics.items.map(itemOf), openingPrice };
}

/** The listings a saved unit holds: the one of a single unit, the several of a bundle. */
function itemsOf(unit: AuctionUnit) {
  return 'items' in unit ? unit.items : [unit.item];
}

/** The form's fields of a saved unit; of an auction without one (never saved), an empty unit. */
export function unitBasicsOf(unit: AuctionUnit | null | undefined): UnitOfForm {
  if (!unit) return { unitType: 'SINGLE_UNIT', unitName: '', items: [], openingPrice: '' };

  return {
    unitType: nameOf(unit.type) === 'BUNDLE' ? 'BUNDLE' : 'SINGLE_UNIT',
    unitName: unit.name,
    items: itemsOf(unit).map((item) => ({
      id: item.id,
      name: item.name,
      ...(item.description ? { description: item.description } : {}),
      quantity: String(item.quantity),
    })),
    openingPrice: String(unit.openingPrice),
  };
}

/** What a listing is filed under, for a new auction to start out listed under the same. */
function subCategoryOf(listing: AuctionListing): PickedSubCategory | null {
  const subCategory = listing.subCategory;
  const categoryId = subCategory?.category?.id ?? listing.category?.id;
  if (!subCategory?.id || !categoryId) return null;
  return {
    id: subCategory.id,
    name: subCategory.name ?? '',
    categoryId,
    categoryName: listing.category?.name ?? '',
  };
}

/** A listing picked for the unit: one of it to begin with. */
export function pickedListingOf(listing: AuctionListing): SelectedListing | null {
  if (!listing.id || !listing.name) return null;
  const subCategory = subCategoryOf(listing);
  return {
    id: listing.id,
    name: listing.name,
    ...(listing.description ? { description: listing.description } : {}),
    quantity: '1',
    ...(subCategory ? { subCategory } : {}),
  };
}

/** How many of a listing the saved unit holds: that stock is the unit's own to keep or give back. */
export function quantityHeldOf(unit: AuctionUnit | null | undefined, listingId: string): number {
  if (!unit) return 0;
  return itemsOf(unit)
    .filter((item) => item.id === listingId)
    .reduce((held, item) => held + item.quantity, 0);
}

/**
 * The most a unit can take of a listing: what no auction holds, and what this auction's saved
 * unit holds already (a change reserves or releases only the difference). Unknown until the
 * listing's stock is read.
 */
export function mostOf(free: number | undefined, held: number): number | undefined {
  return free === undefined ? undefined : free + held;
}

/** What the screen itself can say is wrong with the unit, by field. The stock is the backend's to judge. */
export function unitProblems(basics: UnitOfForm, forward: boolean): Record<string, string> {
  const problems: Record<string, string> = {};

  const name = basics.unitName.trim();
  if (!name) {
    problems.unitName = `Name the unit ${forward ? 'bidders' : 'suppliers'} will see.`;
  } else if (name.length < UNIT_NAME_MIN || name.length > UNIT_NAME_MAX) {
    problems.unitName = `The unit name has ${UNIT_NAME_MIN} to ${UNIT_NAME_MAX} characters.`;
  }

  if (basics.items.length === 0) {
    problems.items = 'Add at least one listing.';
  } else if (basics.unitType === 'SINGLE_UNIT' && basics.items.length > 1) {
    problems.items = 'A single unit holds one listing.';
  } else if (basics.items.some((item) => String(quantityOf(item)) !== item.quantity.trim())) {
    problems.items = 'A quantity is a whole number, at least 1.';
  }

  const openingPrice = Number.parseFloat(basics.openingPrice);
  if (!basics.openingPrice || Number.isNaN(openingPrice) || openingPrice <= 0) {
    problems.openingPrice = `Enter ${forward ? 'an opening' : 'a starting'} price above zero.`;
  }
  return problems;
}
