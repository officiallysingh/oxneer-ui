'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { createRole, isRoleNameTaken, type Role } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form';

import { useNameAvailability, type NameAvailability } from '@/hooks/admin';
import { api } from '@/lib/api';
import { showProblemOnForm } from '@/lib/forms/show-problem';

import {
  nameFromLabel,
  NEW_ROLE,
  roleCreation,
  roleRules,
  takenMessage,
  type RoleFormValues,
} from '../_lib/role-form';
import { namingWhatIsTaken } from './roleDuplicates';
import { roleQueries } from './roleQueries';

export interface RoleCreationForm {
  form: UseFormReturn<RoleFormValues>;
  nameAvailability: NameAvailability;
  /** The label as typed. Until the name is typed too, it follows the label. */
  typeLabel: (label: string) => void;
  typeName: (name: string) => void;
  submit: () => Promise<void>;
  isCreating: boolean;
}

interface RoleCreationOptions {
  /** What the form starts with: a copy of another role, or a label from the search. */
  initial?: Partial<RoleFormValues>;
  /** Every role there is: a new one must differ from each in name, label and description. */
  roles: readonly Role[];
  onCreated: () => void;
}

const nameIsTaken = (name: string) => isRoleNameTaken(api, name);
/** Only a name the backend would take is asked for. */
const CHECKABLE_NAME = /^[A-Za-z._-]{3,}$/;

/** The form that creates a role: its rules, the name that follows the label, what the backend refuses. */
export function useRoleCreation({
  initial,
  roles,
  onCreated,
}: RoleCreationOptions): RoleCreationForm {
  const queryClient = useQueryClient();
  const [startsWith] = useState<RoleFormValues>(() => {
    const values = { ...NEW_ROLE, ...initial };
    return { ...values, name: values.name || nameFromLabel(values.label) };
  });
  const [nameFollowsLabel, setNameFollowsLabel] = useState(!initial?.name);

  const form = useForm<RoleFormValues>({
    resolver: zodResolver(roleRules(roles)),
    defaultValues: startsWith,
  });
  const typedName = useWatch({ control: form.control, name: 'name' });
  const nameAvailability = useNameAvailability(typedName, {
    check: nameIsTaken,
    pattern: CHECKABLE_NAME,
  });

  // A field checked once is checked again as it is typed, so that its message goes when it is right.
  const typed = { shouldDirty: true, shouldValidate: form.formState.isSubmitted };

  const typeLabel = (label: string) => {
    form.setValue('label', label, typed);
    if (nameFollowsLabel) form.setValue('name', nameFromLabel(label), typed);
  };

  const typeName = (name: string) => {
    setNameFollowsLabel(false);
    form.setValue('name', name, typed);
  };

  const creation = useMutation({
    mutationFn: async (values: RoleFormValues) => {
      const role = roleCreation(values);
      try {
        return await createRole(api, role);
      } catch (refusal) {
        throw await namingWhatIsTaken(refusal, role, queryClient);
      }
    },
    onSuccess: (_created, values) => {
      void queryClient.invalidateQueries({ queryKey: roleQueries.all });
      toast.success(`${values.label} created`);
      onCreated();
    },
    onError: (error) => showProblemOnForm(form, error),
  });

  const submit = form.handleSubmit((values) => {
    if (nameAvailability === 'taken') {
      form.setError(
        'name',
        { type: 'taken', message: takenMessage('name') },
        { shouldFocus: true },
      );
      return;
    }
    creation.mutate(values);
  });

  return {
    form,
    nameAvailability,
    typeLabel,
    typeName,
    submit: () => submit(),
    isCreating: creation.isPending,
  };
}
