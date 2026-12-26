'use client';

import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { categoryTree } from '../_lib/category-tree';
import { categoryQueries } from '@/hooks/categoryQueries';

/**
 * Every category with its sub-categories. The backend answers them as two lists and takes no
 * search, so the two are read whole and put together here; the search is the page's.
 */
export function useCategoriesList() {
  const queryClient = useQueryClient();
  const categories = useQuery(categoryQueries.list());
  const subCategories = useQuery(categoryQueries.subCategories());

  const tree = useMemo(
    () => categoryTree(categories.data ?? [], subCategories.data ?? []),
    [categories.data, subCategories.data],
  );

  return {
    tree,
    /** Whether both lists of an earlier read are there to show, also when the last read failed. */
    hasRowsReadBefore: categories.data !== undefined && subCategories.data !== undefined,
    isLoading: categories.isPending || subCategories.isPending,
    isReading: categories.isFetching || subCategories.isFetching,
    /** Why the last read failed. What was read before, if anything, stays. */
    problem: categories.error ?? subCategories.error,
    refresh: () => void queryClient.invalidateQueries({ queryKey: categoryQueries.all }),
  };
}

export type CategoriesList = ReturnType<typeof useCategoriesList>;
