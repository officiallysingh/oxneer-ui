'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  createCategory,
  createSubCategory,
  isApiProblem,
  updateCategory,
  updateSubCategory,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';

import { api } from '@/lib/api';
import { showProblemOnForm } from '@/lib/forms/show-problem';

import { CATEGORIES } from '../_lib/category-actions';
import {
  categoryRules,
  changeOf,
  creationOf,
  formValuesOf,
  nounOf,
  takenMessage,
  type CategoryFormValues,
} from '../_lib/category-form';
import type { CategoryFormTarget, CategoryRow } from '../_lib/category-tree';
import { categoryQueries } from '@/hooks/categoryQueries';

export interface CategoryForm {
  form: UseFormReturn<CategoryFormValues>;
  submit: () => Promise<void>;
  isSaving: boolean;
}

/**
 * The record a form page is open for: the one the list had first. The list is read again every
 * half minute, and a form is not filled again while someone types in it. So the record of a later
 * read is not the form's: compared with it, a field would be sent as "changed" where it only shows
 * what someone else has changed since. And a record someone else deleted would take the form away
 * with what was typed; the save says that it is gone.
 */
export function useOpenedTarget(found: CategoryFormTarget | null): CategoryFormTarget | null {
  const [opened, setOpened] = useState(found);
  // A record made a moment ago is not in the list yet: it is the form's once a read has it.
  if (!opened && found) setOpened(found);
  return opened ?? found;
}

/** Sends what the form holds: a creation, or the change of what differs from the saved record. */
async function save(target: CategoryFormTarget, values: CategoryFormValues): Promise<void> {
  const saved = formValuesOf(target);
  switch (target.kind) {
    case 'newCategory':
      return void (await createCategory(api, creationOf(values)));
    case 'newSubCategory':
      return void (await createSubCategory(api, target.parent.id, creationOf(values)));
    case 'category':
      return updateCategory(api, target.saved.id, changeOf(values, saved));
    case 'subCategory':
      return updateSubCategory(api, target.saved.id, changeOf(values, saved));
  }
}

/**
 * The form that creates or changes a category or a sub-category. Nothing here has a version,
 * so the last change wins. After a save the person is back on the list.
 */
export function useCategoryForm(
  current: CategoryFormTarget,
  tree: readonly CategoryRow[],
): CategoryForm {
  // What the form was filled from: a later read of the list does not move it (`useOpenedTarget`).
  const [target] = useState(current);
  const router = useRouter();
  const queryClient = useQueryClient();
  const saved = formValuesOf(target);
  const creates = target.kind === 'newCategory' || target.kind === 'newSubCategory';
  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryRules(target, tree)),
    defaultValues: saved,
  });

  const backToTheList = () => router.push(CATEGORIES);

  const saving = useMutation({
    mutationFn: (values: CategoryFormValues) => save(target, values),
    onSuccess: (_, values) => {
      void queryClient.invalidateQueries({ queryKey: categoryQueries.all });
      toast.success(`${values.name} ${creates ? 'added' : 'saved'}`);
      backToTheList();
    },
    onError: (refusal) => {
      // The only thing a category can conflict in is its name; the backend names no field.
      if (isApiProblem(refusal) && refusal.code === 'conflict') {
        form.setError('name', { message: takenMessage(nounOf(target)) }, { shouldFocus: true });
        void queryClient.invalidateQueries({ queryKey: categoryQueries.all });
        return;
      }
      showProblemOnForm(form, refusal);
    },
  });

  const submit = form.handleSubmit((values) => {
    // The backend refuses a change of nothing; there is nothing to save then.
    const nothingChanged = !creates && Object.keys(changeOf(values, saved)).length === 0;
    if (nothingChanged) return backToTheList();
    saving.mutate(values);
  });

  return { form, submit: () => submit(), isSaving: saving.isPending };
}
