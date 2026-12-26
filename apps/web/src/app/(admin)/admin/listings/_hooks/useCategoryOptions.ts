'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { categoryQueries } from '@/app/(admin)/admin/master/categories/_hooks/categoryQueries';
import type { CheckListOption } from '@/components/common/admin/SearchableCheckList';

const NONE: CheckListOption[] = [];

/**
 * The categories and the sub-categories a list is filtered by. While they are read, and when
 * they cannot be read, the filters offer none: the list itself works without them.
 */
export function useCategoryOptions() {
  const categories = useQuery(categoryQueries.list()).data;
  const subCategories = useQuery(categoryQueries.subCategories()).data;

  const categoryOptions = useMemo(
    () =>
      categories
        ?.filter((category) => category.id)
        .map((category) => ({ value: category.id ?? '', label: category.name ?? '' })) ?? NONE,
    [categories],
  );
  const subCategoryOptions = useMemo(
    () =>
      subCategories
        ?.filter((subCategory) => subCategory.id)
        .map((subCategory) => ({
          value: subCategory.id ?? '',
          label: subCategory.name ?? '',
          sublabel: subCategory.category?.name ?? undefined,
        })) ?? NONE,
    [subCategories],
  );

  return { categoryOptions, subCategoryOptions };
}
