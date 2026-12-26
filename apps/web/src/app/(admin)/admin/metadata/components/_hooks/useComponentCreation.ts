'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { createComponent } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';

import { api } from '@/lib/api';
import { showProblemOnForm } from '@/lib/forms/show-problem';

import {
  componentCreationOf,
  componentRules,
  NEW_COMPONENT,
  type ComponentFormValues,
} from '../_lib/component-form';
import { readComponentsAgain } from './componentQueries';
import { namingTheTakenField } from './componentRefusals';

/** The form that creates a component: its rules, and what the backend refuses at its field. */
export function useComponentCreation(onCreated: () => void) {
  const queryClient = useQueryClient();
  const form = useForm<ComponentFormValues>({
    resolver: zodResolver(componentRules(NEW_COMPONENT)),
    defaultValues: NEW_COMPONENT,
  });

  const creation = useMutation({
    mutationFn: async (values: ComponentFormValues) => {
      const component = componentCreationOf(values);
      try {
        return await createComponent(api, component);
      } catch (refusal) {
        throw await namingTheTakenField(refusal, component);
      }
    },
    onSuccess: (_created, values) => {
      void readComponentsAgain(queryClient);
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
