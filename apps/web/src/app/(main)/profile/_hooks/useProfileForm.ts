'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  availabilityOf,
  isApiProblem,
  updateOwnProfile,
  type OwnProfileChange,
  type SessionInfo,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';

import { sentenceOfAvailability } from '@/components/auth/registration-form';
import { useSession } from '@/hooks/useSession';
import { api } from '@/lib/api';
import { showProblemOnForm } from '@/lib/forms/show-problem';

import {
  hasChange,
  profileChangeOf,
  profileRules,
  profileValuesOf,
  type ProfileValues,
} from '../_lib/profile-form';

/** A conflict names no field (BF-00-40), so the one thing that can be taken is asked about. */
async function isTakenMobile(error: unknown, change: OwnProfileChange): Promise<boolean> {
  if (!isApiProblem(error) || !error.is('conflict') || !change.mobileNo) return false;
  try {
    return (await availabilityOf(api, { mobileNo: change.mobileNo })) === 'taken';
  } catch {
    return false;
  }
}

/**
 * The form of a person's own name, mobile number and picture. It sends only what was changed,
 * and then shows the person as the backend holds them.
 */
export function useProfileForm(user: SessionInfo) {
  const { refresh } = useSession();
  const saved = useMemo(() => profileValuesOf(user), [user]);
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileRules(saved)),
    // A change made elsewhere (another tab) reaches the fields the person has not touched here.
    values: saved,
    resetOptions: { keepDirtyValues: true },
  });

  /** Puts the form at rest on these values; `reset` alone would keep what was typed. */
  const showAsSaved = (values: ProfileValues) => form.reset(values, { keepDirtyValues: false });

  async function showRefusal(error: unknown, change: OwnProfileChange) {
    if (await isTakenMobile(error, change)) {
      const message = sentenceOfAvailability('mobileNo', 'taken') ?? undefined;
      return form.setError('mobileNo', { type: 'taken', message }, { shouldFocus: true });
    }
    showProblemOnForm(form, error);
  }

  const save = useMutation({
    mutationFn: async (change: OwnProfileChange) => {
      await updateOwnProfile(api, change);
      // Saved by now: a read that fails after it must not call the save failed.
      return refresh().catch(() => null);
    },
    onSuccess: (fresh) => {
      showAsSaved(fresh ? profileValuesOf(fresh) : form.getValues());
      toast.success('Profile saved');
    },
    onError: showRefusal,
  });

  const submit = form.handleSubmit((values) => {
    const change = profileChangeOf(values, saved);
    // Only a space was typed: there is nothing to send.
    if (!hasChange(change)) return showAsSaved(saved);
    save.mutate(change);
  });

  return {
    form,
    submit,
    discard: () => showAsSaved(saved),
    isSaving: save.isPending,
  };
}
