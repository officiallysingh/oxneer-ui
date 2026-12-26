'use client';

import { useSession } from '@/hooks/useSession';

import { categoryActions, mayAddCategory, subCategoryActions } from '../_lib/category-actions';

/** What the signed-in user may do to categories and sub-categories: the feature's table, asked for the viewer. */
export function useCategoryActionStates() {
  const { viewer } = useSession();
  return {
    mayAddCategory: mayAddCategory(viewer),
    ofCategory: categoryActions(viewer),
    ofSubCategory: subCategoryActions(viewer),
  };
}

export type CategoryActionStates = ReturnType<typeof useCategoryActionStates>;
