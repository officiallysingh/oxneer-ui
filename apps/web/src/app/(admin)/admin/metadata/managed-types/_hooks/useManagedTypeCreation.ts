'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { createManagedType, type ManagedTypeKind } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';

import { api } from '@/lib/api';
import { showProblemOnForm } from '@/lib/forms/show-problem';

import type { TemplateFormValues } from '../../_lib/template-form';
import { creationOf, creationRules } from '../_lib/managed-type-form';
import { readManagedTypesAgain } from './managedTypeQueries';
import { namingTheTakenField } from './managedTypeRefusals';

/**
 * The form that creates a catalogue or a form: its rules, and what the backend refuses at its
 * field. `initial` is empty, or the fields of the type that is duplicated.
 */
export function useManagedTypeCreation(
  kind: ManagedTypeKind,
  initial: TemplateFormValues,
  onCreated: () => void,
) {
  const queryClient = useQueryClient();
  const form = useForm<TemplateFormValues>({
    resolver: zodResolver(creationRules),
    defaultValues: initial,
  });

  const creation = useMutation({
    mutationFn: async (values: TemplateFormValues) => {
      const type = creationOf(kind, values);
      try {
        return await createManagedType(api, type);
      } catch (refusal) {
        throw await namingTheTakenField(refusal, type);
      }
    },
    onSuccess: (_created, values) => {
      void readManagedTypesAgain(queryClient);
      toast.success(`${values.name} created`);
      onCreated();
    },
    onError: (error) => showProblemOnForm(form, error),
  });

  return {
    form,
    submit: form.handleSubmit((values) => creation.mutate(values)),
    isCreating: creation.isPending,
  };
}
