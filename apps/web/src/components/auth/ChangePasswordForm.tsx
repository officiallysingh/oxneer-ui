'use client';

import { Button } from '@oxneer/ui';
import { Loader2 } from 'lucide-react';

import { PASSWORD_RULES } from '@/lib/validation';

import { PasswordField } from './PasswordField';
import type { OwnPasswordChangeForm } from './useOwnPasswordChange';

interface ChangePasswordFormProps {
  change: OwnPasswordChangeForm;
  /** What the current password is to the person: "Password from the email", "Current password". */
  currentPasswordLabel: string;
  /** Unique on the page: the fields' ids start with it. */
  id: string;
}

/**
 * The current and the new password of a signed-in person. The screen that holds a mailed
 * password and the profile both show it, on a `useOwnPasswordChange` of their own.
 */
export function ChangePasswordForm({ change, currentPasswordLabel, id }: ChangePasswordFormProps) {
  const { form, submit, isBusy, hasChanged } = change;
  const isOff = isBusy || hasChanged;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <PasswordField
        control={form.control}
        name="oldPassword"
        id={`${id}-current`}
        label={currentPasswordLabel}
        autoComplete="current-password"
        disabled={isOff}
      />
      <PasswordField
        control={form.control}
        name="newPassword"
        id={`${id}-new`}
        label="New password"
        autoComplete="new-password"
        hint={PASSWORD_RULES}
        disabled={isOff}
      />
      <Button type="submit" className="h-11 w-full text-base font-medium" disabled={isOff}>
        {isOff && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
        {isOff ? 'Changing your password…' : 'Change password'}
      </Button>
    </form>
  );
}
