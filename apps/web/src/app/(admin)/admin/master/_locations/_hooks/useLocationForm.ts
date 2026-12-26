'use client';

import { isApiProblem } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  useForm,
  type DefaultValues,
  type FieldValues,
  type Path,
  type Resolver,
  type UseFormReturn,
} from 'react-hook-form';

import { showProblemOnForm } from '@/lib/forms/show-problem';

import { readLocationsAgain } from './locationQueries';

/** What a field is refused with before or after sending. */
export interface FieldRefusal<Values extends FieldValues> {
  field: Path<Values>;
  message: string;
}

interface LocationFormOptions<Values extends FieldValues> {
  resolver: Resolver<Values>;
  /** What the form begins with: the saved record, or an empty one. */
  saved: Values;
  /** Whether the values differ from the saved record. A change of nothing is not sent: the backend refuses it. */
  changesNothing: (values: Values) => boolean;
  send: (values: Values) => Promise<unknown>;
  /** What is said once it is saved: "Pune added". */
  saidWhenSaved: (values: Values) => string;
  /** Closes the form. `saved` holds the values when something was saved. */
  onDone: (saved: Values | null) => void;
  /** Where a 409 `conflict` belongs: the backend names no field (BF-00-45). */
  conflict?: FieldRefusal<Values>;
  /** A refusal the form can know only by asking the backend first; `null` when there is none. */
  refusalBeforeSending?: (values: Values) => Promise<FieldRefusal<Values> | null>;
}

export interface LocationForm<Values extends FieldValues> {
  form: UseFormReturn<Values>;
  submit: () => void;
  isSaving: boolean;
}

/**
 * The form of a state, a city or an area, in its dialog. Nothing here has a version, so the last
 * change wins. After a save everything about locations is read again.
 */
export function useLocationForm<Values extends FieldValues>(
  options: LocationFormOptions<Values>,
): LocationForm<Values> {
  const queryClient = useQueryClient();
  const form = useForm<Values>({
    resolver: options.resolver,
    defaultValues: options.saved as DefaultValues<Values>,
  });

  const refuse = ({ field, message }: FieldRefusal<Values>) =>
    form.setError(field, { message }, { shouldFocus: true });

  const saving = useMutation({
    mutationFn: options.send,
    onSuccess: (_, values) => {
      void readLocationsAgain(queryClient);
      toast.success(options.saidWhenSaved(values));
      options.onDone(values);
    },
    onError: (refusal) => {
      if (options.conflict && isApiProblem(refusal) && refusal.code === 'conflict') {
        refuse(options.conflict);
        void readLocationsAgain(queryClient);
        return;
      }
      showProblemOnForm(form, refusal);
    },
  });

  const submit = form.handleSubmit(async (values) => {
    if (options.changesNothing(values)) return options.onDone(null);
    const refusal = await options.refusalBeforeSending?.(values);
    if (refusal) return refuse(refusal);
    saving.mutate(values);
  });

  return {
    form,
    submit: () => void submit(),
    isSaving: saving.isPending || form.formState.isSubmitting,
  };
}
