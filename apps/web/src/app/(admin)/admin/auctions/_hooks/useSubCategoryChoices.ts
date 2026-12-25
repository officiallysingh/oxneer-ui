'use client';

import { listSubCategories } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api';

import { categoryChoicesOf, type CategoryChoice } from '../_lib/wizard/subCategories';

/** The master data's categories with their sub-categories; read again after a save refused one. */
export const SUB_CATEGORY_CHOICES_KEY = ['auctions', 'sub-category-choices'] as const;

const NONE: CategoryChoice[] = [];
/** An administrator changes the master data now and then: not kept for long. */
const FRESH_FOR_MS = 60_000;

export interface SubCategoryChoices {
  /** The categories, each with its sub-categories, by name. */
  categories: CategoryChoice[];
  /** The first answer is on its way. */
  isReading: boolean;
  /** They could not be read. */
  failed: boolean;
  readAgain: () => void;
}

/** What an auction can be listed under: the categories and their sub-categories. */
export function useSubCategoryChoices(): SubCategoryChoices {
  const read = useQuery({
    queryKey: SUB_CATEGORY_CHOICES_KEY,
    queryFn: () => listSubCategories(api),
    select: categoryChoicesOf,
    staleTime: FRESH_FOR_MS,
  });

  return {
    categories: read.data ?? NONE,
    isReading: read.isPending,
    failed: read.isError,
    readAgain: () => void read.refetch(),
  };
}
