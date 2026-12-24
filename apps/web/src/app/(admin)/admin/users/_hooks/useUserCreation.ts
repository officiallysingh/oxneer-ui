'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { createUser, isUserAvailable } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form';

import { useNameAvailability, type NameAvailability } from '@/hooks/admin';
import { useSession } from '@/hooks/useSession';
import { api } from '@/lib/api';
import { showProblemOnForm } from '@/lib/forms/show-problem';
import { USERNAME_PATTERN } from '@/lib/validation';

import { NEW_USER, newUserRules, userCreation, type UserFormValues } from '../_lib/user-form';
import { namingWhatIsTaken } from './userDuplicates';
import { userQueries } from './userQueries';

/** Where the person goes after the user is created: back to the list, or on to the next user. */
export type AfterCreation = 'list' | 'another';

export interface UserCreationForm {
  form: UseFormReturn<UserFormValues>;
  usernameAvailability: NameAvailability;
  create: (then: AfterCreation) => Promise<void>;
  /** Which of the two buttons is at work, or null. */
  creating: AfterCreation | null;
}

interface UserCreationOptions {
  /** After the user is created. For `another` the form is empty again. */
  onCreated: (then: AfterCreation) => void;
}

const usernameIsTaken = async (username: string) => !(await isUserAvailable(api, { username }));

/** The form that creates a user: its rules, the username check and what the backend refuses. */
export function useUserCreation({ onCreated }: UserCreationOptions): UserCreationForm {
  const { viewer } = useSession();
  const queryClient = useQueryClient();
  const form = useForm<UserFormValues>({
    resolver: zodResolver(newUserRules),
    defaultValues: NEW_USER,
  });
  const typedUsername = useWatch({ control: form.control, name: 'username' });
  const usernameAvailability = useNameAvailability(typedUsername, {
    check: usernameIsTaken,
    pattern: USERNAME_PATTERN,
  });

  const creation = useMutation({
    mutationFn: async ({ values }: { values: UserFormValues; then: AfterCreation }) => {
      const creation = userCreation(values, viewer.canGiveAccess);
      try {
        return await createUser(api, creation);
      } catch (refusal) {
        throw await namingWhatIsTaken(refusal, creation);
      }
    },
    onSuccess: (_created, { values, then }) => {
      void queryClient.invalidateQueries({ queryKey: userQueries.all });
      toast.success(`@${values.username} created`);
      if (then === 'another') form.reset(NEW_USER);
      onCreated(then);
    },
    onError: (error) => showProblemOnForm(form, error),
  });

  const create = (then: AfterCreation) =>
    form.handleSubmit((values) => {
      if (usernameAvailability === 'taken') {
        form.setError(
          'username',
          { type: 'taken', message: `@${values.username} is already taken` },
          { shouldFocus: true },
        );
        return;
      }
      creation.mutate({ values, then });
    })();

  return {
    form,
    usernameAvailability,
    create,
    creating: creation.isPending ? creation.variables.then : null,
  };
}
