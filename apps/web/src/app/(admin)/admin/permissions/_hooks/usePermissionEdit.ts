'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { updatePermission, type Permission } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';

import { api } from '@/lib/api';
import { showProblemOnForm } from '@/lib/forms/show-problem';

import { roleQueries } from '../../roles/_hooks/roleQueries';
import {
  permissionChange,
  permissionRules,
  permissionToFormValues,
  type PermissionFormValues,
} from '../_lib/permission-form';
import { permissionQueries } from './permissionQueries';

export interface PermissionEdit {
  form: UseFormReturn<PermissionFormValues>;
  submit: () => Promise<void>;
  discard: () => void;
  isSaving: boolean;
}

interface PermissionEditOptions {
  /** The permission as the list read it when the form opened. The form is filled from it once. */
  permission: Permission;
  onSaved: () => void;
}

/**
 * The form that changes a permission's label and description. A permission has no version, so
 * nothing is sent with the change, and the last one wins.
 *
 * What is sent is what differs from the values the form was filled from. The list is read again
 * while the form is open, and a field compared with a later read would be sent as "changed" where
 * it only shows what someone else has changed since: their change would be undone without a word.
 */
export function usePermissionEdit({ permission, onSaved }: PermissionEditOptions): PermissionEdit {
  const queryClient = useQueryClient();
  const [saved] = useState(() => permissionToFormValues(permission));
  const form = useForm<PermissionFormValues>({
    resolver: zodResolver(permissionRules),
    defaultValues: saved,
  });

  const save = useMutation({
    mutationFn: (values: PermissionFormValues) =>
      updatePermission(api, permission.id, permissionChange(values, saved)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: permissionQueries.all });
      // A role is read with its permissions, each with its label.
      void queryClient.invalidateQueries({ queryKey: roleQueries.all });
      toast.success('Permission saved');
      onSaved();
    },
    onError: (error) => showProblemOnForm(form, error),
  });

  const submit = form.handleSubmit((values) => {
    const nothingChanged = Object.keys(permissionChange(values, saved)).length === 0;
    if (!nothingChanged) save.mutate(values);
  });

  return {
    form,
    submit: () => submit(),
    discard: () => form.reset(saved),
    isSaving: save.isPending,
  };
}
