'use client';

import {
  deleteCategory as deleteCategoryCall,
  deleteSubCategory as deleteSubCategoryCall,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import type { CategoryRow, SubCategoryRow } from '../_lib/category-tree';
import { categoryQueries } from '@/hooks/categoryQueries';

/** What is done from the list: deleting a category or a sub-category. The lists are read again afterwards. */
export function useCategoryActions() {
  const queryClient = useQueryClient();
  // As mutations, so that the app handles what no screen does: an ended session, a lost permission.
  const categoryDeletion = useMutation({ mutationFn: (id: string) => deleteCategoryCall(api, id) });
  const subCategoryDeletion = useMutation({
    mutationFn: (id: string) => deleteSubCategoryCall(api, id),
  });

  const deleted = async (name: string, deletion: Promise<void>): Promise<void> => {
    try {
      await deletion;
      toast.success(`${name} deleted`);
    } catch (refusal) {
      tellProblem(refusal);
    } finally {
      void queryClient.invalidateQueries({ queryKey: categoryQueries.all });
    }
  };

  return {
    deleteCategory: (category: CategoryRow) =>
      deleted(category.name, categoryDeletion.mutateAsync(category.id)),
    deleteSubCategory: (subCategory: SubCategoryRow) =>
      deleted(subCategory.name, subCategoryDeletion.mutateAsync(subCategory.id)),
  };
}
