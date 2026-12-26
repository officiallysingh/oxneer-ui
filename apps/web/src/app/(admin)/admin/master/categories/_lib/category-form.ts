/** The form of a category and of a sub-category: its values, its rules, and how they become a request. */
import type {
  CategoryChange,
  CategoryCreation,
  SubCategoryChange,
  SubCategoryCreation,
} from '@oxneer/api';
import { z } from 'zod';

import type { CategoryFormTarget, CategoryRow } from './category-tree';

/** The fields are named as the backend names them. */
export interface CategoryFormValues {
  name: string;
  icon: string;
  /** The category a sub-category belongs to. Empty in the form of a category. */
  categoryId: string;
}

export type CategoryFormField = keyof CategoryFormValues;

/** DOM id of a field's input; its wrapper is `${fieldId(f)}-field`. */
export const fieldId = (field: CategoryFormField) => `category-${field}`;

const isSubCategory = (target: CategoryFormTarget) =>
  target.kind === 'newSubCategory' || target.kind === 'subCategory';

/** "category" or "sub-category": what the form's texts call its record. */
export const nounOf = (target: CategoryFormTarget) =>
  isSubCategory(target) ? 'sub-category' : 'category';

export function formValuesOf(target: CategoryFormTarget): CategoryFormValues {
  switch (target.kind) {
    case 'newCategory':
      return { name: '', icon: '', categoryId: '' };
    case 'category':
      return { name: target.saved.name, icon: target.saved.icon, categoryId: '' };
    case 'newSubCategory':
      return { name: '', icon: '', categoryId: target.parent.id };
    case 'subCategory':
      return { name: target.saved.name, icon: target.saved.icon, categoryId: target.parent.id };
  }
}

/**
 * The names the record may not take: the backend keeps the names of the categories unique, and
 * those of the sub-categories across all categories, whatever the case. The record's own name
 * is not among them.
 */
export function takenNames(target: CategoryFormTarget, tree: readonly CategoryRow[]): string[] {
  const ownId = 'saved' in target ? target.saved.id : null;
  const others = isSubCategory(target) ? tree.flatMap((category) => category.subCategories) : tree;
  return others.filter((other) => other.id !== ownId).map((other) => other.name.toLowerCase());
}

// The backend's rules (`CategoryCreationRQ` and its three siblings).
const NAME_MIN = 2;
const NAME_MAX = 100;
const ICON_MIN = 2;
const ICON_MAX = 255;

/**
 * The rules of the form. The backend answers a name that is taken with a conflict that names no
 * field (BF-00-45), takes no icon of one character, though some emojis are one (BF-50-04), and
 * has no way to take an icon away, so each is said here before anything is sent.
 */
export function categoryRules(target: CategoryFormTarget, tree: readonly CategoryRow[]) {
  const taken = takenNames(target, tree);
  const noun = nounOf(target);
  const savedIcon = 'saved' in target ? target.saved.icon : '';

  return z.object({
    name: z
      .string()
      .trim()
      .min(1, 'Name is required')
      .min(NAME_MIN, `Name needs at least ${NAME_MIN} characters`)
      .max(NAME_MAX, `Name can have at most ${NAME_MAX} characters`)
      .refine((name) => !taken.includes(name.toLowerCase()), takenMessage(noun)),
    icon: z
      .string()
      .max(ICON_MAX, 'This icon can’t be saved. Pick another.')
      .refine((icon) => icon !== '' || savedIcon === '', 'An icon can be replaced, not removed')
      .refine((icon) => icon === '' || icon.length >= ICON_MIN, {
        message: 'This icon can’t be saved. Pick another.',
      }),
    categoryId: z.string(),
  });
}

export const takenMessage = (noun: string) => `Another ${noun} has this name`;

/** The request that creates the record: an icon is sent only when one was picked. */
export function creationOf(values: CategoryFormValues): CategoryCreation & SubCategoryCreation {
  return values.icon ? { name: values.name, icon: values.icon } : { name: values.name };
}

/** The request that changes the record: only what differs from the saved one. */
export function changeOf(
  values: CategoryFormValues,
  saved: CategoryFormValues,
): CategoryChange & SubCategoryChange {
  const change: CategoryChange & SubCategoryChange = {};
  if (values.name !== saved.name) change.name = values.name;
  if (values.icon !== saved.icon) change.icon = values.icon;
  if (values.categoryId !== saved.categoryId) change.categoryId = values.categoryId;
  return change;
}
