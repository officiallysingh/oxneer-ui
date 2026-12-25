'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  availabilityOf,
  isApiProblem,
  registerAccount,
  signIn,
  type SessionInfo,
} from '@oxneer/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form';

import { api } from '@/lib/api';
import { showProblemOnForm } from '@/lib/forms/show-problem';
import { endSessionHere } from '@/lib/query-client';
import { afterSignInPath, signInUrl } from '@/lib/routes';
import { MOBILE_PATTERN, USERNAME_PATTERN } from '@/lib/validation';

import {
  NO_DETAILS,
  registrationOf,
  registrationRules,
  sentenceOfAvailability,
  type AvailabilityState,
  type CheckedField,
  type ProvenEmail,
  type RegistrationValues,
} from './registration-form';
import { useAvailability } from './useAvailability';
import { useSignedInUser } from './useSignedInUser';

const PROOF_EXPIRED = 'registration-ticket-invalid';
const USERNAME_RESERVED = 'username-reserved';

interface RegistrationOptions {
  proof: ProvenEmail;
  /** What the person had typed before, or what Google knows of them. */
  initialValues?: Partial<RegistrationValues>;
  /** A picture to register the person with, as a data URL. */
  profilePicture?: string | null;
  /** The page the person was heading for, to go to once they are signed in. */
  callbackUrl: string | null;
  /** The proof of the email is used up or older than 15 minutes: the email is proven again. */
  onProofExpired: (typed: RegistrationValues) => void;
}

export interface RegistrationForm {
  form: UseFormReturn<RegistrationValues>;
  availability: Record<CheckedField, AvailabilityState>;
  submit: (event: React.FormEvent) => void;
  isBusy: boolean;
}

function hasCode(error: unknown, code: string): boolean {
  return isApiProblem(error) && error.code === code;
}

/**
 * The form a person registers with: its rules, the two values nobody else may have, the
 * registration itself and, since that opens no session, the sign-in with the new password.
 */
export function useRegistration({
  proof,
  initialValues,
  profilePicture = null,
  callbackUrl,
  onProofExpired,
}: RegistrationOptions): RegistrationForm {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { readSignedInUser } = useSignedInUser(callbackUrl);
  const form = useForm<RegistrationValues>({
    resolver: zodResolver(registrationRules),
    defaultValues: { ...NO_DETAILS, ...initialValues },
  });
  const [typedUsername, typedMobileNo] = useWatch({
    control: form.control,
    name: ['username', 'mobileNo'],
  });
  // From then on the username and the number are this person's: asking again would call them taken.
  const [isRegistered, setIsRegistered] = useState(false);
  const availability: Record<CheckedField, AvailabilityState> = {
    username: useAvailability('username', typedUsername, USERNAME_PATTERN, !isRegistered),
    mobileNo: useAvailability('mobileNo', typedMobileNo, MOBILE_PATTERN, !isRegistered),
  };

  /** Null when the account exists but the sign-in did not work: the person signs in themselves. */
  async function signInAs(values: RegistrationValues): Promise<SessionInfo | null> {
    try {
      await signIn(api, { username: values.username.trim(), password: values.password });
      return await readSignedInUser();
    } catch {
      return null;
    }
  }

  /**
   * A duplicate is refused without its field (409 `conflict`, BF-00-40): each of the two values
   * is asked about, and the taken ones are told at their fields. False when none could be named.
   */
  async function showWhatIsTaken(values: RegistrationValues): Promise<boolean> {
    const sent = registrationOf(values, proof);
    const asked: CheckedField[] = sent.mobileNo ? ['username', 'mobileNo'] : ['username'];
    try {
      const answers = await Promise.all(
        asked.map(async (field) => {
          const availability = await availabilityOf(api, { [field]: sent[field] });
          return { field, sentence: sentenceOfAvailability(field, availability) };
        }),
      );
      const notFree = answers.filter(({ sentence }) => sentence !== null);
      for (const { field, sentence } of notFree) {
        form.setError(field, { type: 'taken', message: sentence ?? undefined });
      }
      return notFree.length > 0;
    } catch {
      return false;
    }
  }

  async function showRefusal(error: unknown, values: RegistrationValues) {
    if (hasCode(error, PROOF_EXPIRED)) return onProofExpired(values);
    if (hasCode(error, USERNAME_RESERVED)) {
      const message = sentenceOfAvailability('username', 'reserved') ?? undefined;
      return form.setError('username', { type: 'reserved', message }, { shouldFocus: true });
    }
    if (isApiProblem(error) && error.is('conflict') && (await showWhatIsTaken(values))) return;
    showProblemOnForm(form, error);
  }

  const registration = useMutation({
    mutationFn: async (values: RegistrationValues) => {
      await registerAccount(api, registrationOf(values, proof, profilePicture));
      setIsRegistered(true);
      return signInAs(values);
    },
    onSuccess: (user) => {
      if (user) return router.replace(afterSignInPath(user, callbackUrl));
      endSessionHere(queryClient, 'Your account is ready. Sign in to continue.');
      router.replace(signInUrl(callbackUrl ?? undefined));
    },
    onError: showRefusal,
  });

  const submit = form.handleSubmit((values) => {
    // The field says already why its value cannot be registered.
    const refusedField = (['username', 'mobileNo'] as const).find(
      (field) => sentenceOfAvailability(field, availability[field]) !== null,
    );
    if (refusedField) return form.setFocus(refusedField);
    registration.mutate(values);
  });

  return {
    form,
    availability,
    submit,
    isBusy: registration.isPending || registration.isSuccess,
  };
}
