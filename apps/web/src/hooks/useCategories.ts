'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { categoryTree, type CategoryRow } from '@/components/common/category-tree';

import { categoryQueries } from './categoryQueries';

const NONE: CategoryRow[] = [];

/**
 * Categories with their sub-categories, for list filters. A visitor reads them too. Empty while
 * they are read or when they cannot be: the filters then offer nothing to pick, and the list
 * itself works without them.
 */
export function useCategories(): CategoryRow[] {
  // A filter does not need the master data's 30 seconds: it is read when the list opens.
  const categories = useQuery({ ...categoryQueries.list(), refetchInterval: false }).data;
  const subCategories = useQuery({
    ...categoryQueries.subCategories(),
    refetchInterval: false,
  }).data;

  return useMemo(
    () => (categories ? categoryTree(categories, subCategories ?? []) : NONE),
    [categories, subCategories],
  );
}
