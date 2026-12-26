'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { createListing } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';

import { api } from '@/lib/api';
import { showProblemOnForm } from '@/lib/forms/show-problem';

import {
  creationOf,
  creationRules,
  NEW_LISTING,
  type ListingCreationValues,
} from '../_lib/listing-form';
import { readListingsAgain } from './listingQueries';
import { namingTheRefusedField } from './listingRefusals';

/**
 * The form that creates a listing: its rules, and what the backend refuses at its field.
 * `onCreated` gets the id of the new listing, whose files and catalogue values are added next.
 */
export function useListingCreation(onCreated: (id: string) => void) {
  const queryClient = useQueryClient();
  const form = useForm<ListingCreationValues>({
    resolver: zodResolver(creationRules),
    defaultValues: NEW_LISTING,
  });

  const creation = useMutation({
    mutationFn: async (values: ListingCreationValues) => {
      const listing = creationOf(values);
      try {
        return await createListing(api, listing);
      } catch (refusal) {
        throw await namingTheRefusedField(refusal, listing);
      }
    },
    onSuccess: (created, values) => {
      void readListingsAgain(queryClient);
      toast.success(`${values.name} created`);
      if (created.id) onCreated(created.id);
    },
    onError: (error) => showProblemOnForm(form, error),
  });

  return {
    form,
    submit: form.handleSubmit((values) => creation.mutate(values)),
    isCreating: creation.isPending,
  };
}
