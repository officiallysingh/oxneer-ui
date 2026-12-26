/** The forms of a listing's details: their values, the backend's rules, and how they become requests. */
import type { Listing, ListingChange, ListingCreation } from '@oxneer/api';
import type { FieldErrors } from 'react-hook-form';
import { z } from 'zod';

import type { FormErrorItem } from '@/components/common/admin/FormErrorSummary';
import { tagsRule } from '@/lib/forms/tags';

/** What a listing can be changed in after it was created. */
export interface ListingDetailsValues {
  name: string;
  description: string;
  /** The id of the sub-category. The category follows from it. */
  subCategory: string;
  tags: string[];
}

/** What a listing is created with: the details and, once only, how many are in stock. */
export interface ListingCreationValues extends ListingDetailsValues {
  /** As typed. */
  quantity: string;
}

export const NEW_LISTING: ListingCreationValues = {
  name: '',
  description: '',
  subCategory: '',
  tags: [],
  quantity: '',
};

// The backend's rules (`ListingCreationRQ`, `ListingUpdationRQ`).
export const NAME_MAX = 256;
const NAME_MIN = 2;
export const DESCRIPTION_MAX = 256;
const DESCRIPTION_MIN = 2;
export const TAGS_MAX = 3;
/** The stock is a 32-bit number on the backend. */
export const QUANTITY_MAX = 2_147_483_647;

const WHOLE_NUMBER = /^\d+$/;

const nameRule = z
  .string()
  .trim()
  .min(1, 'Enter a name')
  .min(NAME_MIN, `At least ${NAME_MIN} characters`)
  .max(NAME_MAX, `${NAME_MAX} characters at most`);

/**
 * A listing may have no description. One that was saved with a description keeps one: the
 * backend takes no empty one and reads a missing one as "leave it" (BF-50-12).
 */
function descriptionRule(hadOne: boolean) {
  return z
    .string()
    .trim()
    .refine((text) => text !== '' || !hadOne, 'A description can be replaced, not removed')
    .refine(
      (text) => text === '' || text.length >= DESCRIPTION_MIN,
      `At least ${DESCRIPTION_MIN} characters`,
    )
    .max(DESCRIPTION_MAX, `${DESCRIPTION_MAX} characters at most`);
}

const subCategoryRule = z.string().min(1, 'Choose a sub-category');

const quantityRule = z
  .string()
  .trim()
  .min(1, 'Enter how many are in stock')
  .refine(
    (typed) => WHOLE_NUMBER.test(typed) && Number(typed) >= 1 && Number(typed) <= QUANTITY_MAX,
    `A whole number from 1 to ${QUANTITY_MAX.toLocaleString('en-IN')}`,
  );

export const creationRules = z.object({
  name: nameRule,
  description: descriptionRule(false),
  subCategory: subCategoryRule,
  tags: tagsRule(TAGS_MAX),
  quantity: quantityRule,
});

/** The rules of a change. `held` is the listing as the form holds it. */
export function detailsRules(held: ListingDetailsValues) {
  return z.object({
    name: nameRule,
    description: descriptionRule(held.description !== ''),
    subCategory: subCategoryRule,
    tags: tagsRule(TAGS_MAX),
  });
}

export function detailsValuesOf(listing: Listing): ListingDetailsValues {
  return {
    name: listing.name,
    description: listing.description,
    subCategory: listing.subCategory?.id ?? '',
    tags: listing.tags,
  };
}

/** The listing as the request that creates it. What was left empty is left out. */
export function creationOf(values: ListingCreationValues): ListingCreation {
  return {
    name: values.name,
    ...(values.description && { description: values.description }),
    quantity: Number(values.quantity),
    subCategory: values.subCategory,
    ...(values.tags.length > 0 && { tags: values.tags }),
  };
}

/** Only the details that were changed. */
export function detailsChangeOf(
  values: ListingDetailsValues,
  changed: readonly (keyof ListingDetailsValues)[],
): ListingChange {
  return {
    ...(changed.includes('name') && { name: values.name }),
    ...(changed.includes('description') && { description: values.description }),
    ...(changed.includes('subCategory') && { subCategory: values.subCategory }),
    ...(changed.includes('tags') && { tags: values.tags }),
  };
}

/** The ids of the form's inputs, which the summary of a refused form links to. */
export const LISTING_FIELD_IDS = {
  name: 'listing-name',
  description: 'listing-description',
  subCategory: 'listing-sub-category',
  tags: 'listing-tags',
  quantity: 'listing-quantity',
} as const;

const LABELS: Record<keyof ListingCreationValues, string> = {
  name: 'Name',
  description: 'Description',
  subCategory: 'Sub-category',
  tags: 'Tags',
  quantity: 'Quantity',
};

const ORDER_ON_SCREEN = ['name', 'description', 'subCategory', 'tags', 'quantity'] as const;

/** What is wrong with the form, in the order of the screen, each with the field to jump to. */
export function listingErrorItems(errors: FieldErrors<ListingCreationValues>): FormErrorItem[] {
  const items: FormErrorItem[] = [];
  for (const field of ORDER_ON_SCREEN) {
    const message = errors[field]?.message;
    if (message) items.push({ fieldId: LISTING_FIELD_IDS[field], label: LABELS[field], message });
  }
  return items;
}
