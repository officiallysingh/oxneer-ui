'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { changeOwnPassword, isApiProblem } from '@oxneer/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { api } from '@/lib/api';
import { showProblemOnForm } from '@/lib/forms/show-problem';
import { endSessionHere } from '@/lib/query-client';
import { signInUrl } from '@/lib/routes';
import { PASSWORD_ERROR, PASSWORD_PATTERN } from '@/lib/validation';

const OLD_PASSWORD_WRONG = 'password-change-old-password-wrong';
const CHANGED = 'Password changed. Sign in with your new password.';

function rulesOf(currentPasswordLabel: string) {
  return (
    z
      .object({
        oldPassword: z.string().min(1, `Enter the ${currentPasswordLabel.toLowerCase()}`),
        newPassword: z
          .string()
          .min(1, 'Choose a new password')
          .regex(PASSWORD_PATTERN, PASSWORD_ERROR),
      })
      // The platform takes the current password as the new one (BF-10-08). The form does not.
      .refine(({ oldPassword, newPassword }) => newPassword !== oldPassword, {
        path: ['newPassword'],
        message: 'Choose a password other than the current one',
      })
  );
}

export type OwnPasswordValues = z.infer<ReturnType<typeof rulesOf>>;

/**
 * A signed-in person's change of their own password. The change ends every session of theirs,
 * this one too: the sign-in page comes next and says why. `returnTo` is the page the person
 * comes back to once they have signed in again.
 */
export function useOwnPasswordChange(currentPasswordLabel: string, returnTo?: string) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const form = useForm<OwnPasswordValues>({
    resolver: zodResolver(rulesOf(currentPasswordLabel)),
    defaultValues: { oldPassword: '', newPassword: '' },
  });

  const change = useMutation({
    mutationFn: (values: OwnPasswordValues) => changeOwnPassword(api, values),
    onSuccess: () => {
      endSessionHere(queryClient, CHANGED);
      router.replace(signInUrl(returnTo));
    },
    onError: (error) => {
      if (isApiProblem(error) && error.code === OLD_PASSWORD_WRONG) {
        const message = 'The current password is wrong';
        return form.setError('oldPassword', { type: 'wrong', message }, { shouldFocus: true });
      }
      showProblemOnForm(form, error);
    },
  });

  return {
    form,
    submit: form.handleSubmit((values) => change.mutate(values)),
    isBusy: change.isPending,
    /** The password is changed and the person is on the way to the sign-in page. */
    hasChanged: change.isSuccess,
  };
}

export type OwnPasswordChangeForm = ReturnType<typeof useOwnPasswordChange>;
