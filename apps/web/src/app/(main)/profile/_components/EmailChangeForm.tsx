'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@oxneer/ui';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';

import { ControlledFormField } from '@/components/common/admin/ControlledFormField';
import { SaveButton } from '@/components/common/admin/SaveButton';
import { showProblemOnForm } from '@/lib/forms/show-problem';

import type { EmailChange } from '../_hooks/useEmailChange';
import { newEmailRules, type NewEmailValues } from '../_lib/email-change';

interface EmailChangeFormProps {
  change: EmailChange;
  currentEmail: string;
  /** The address that waits already, when the person wants another one in its place. */
  waitingEmail?: string | null;
  /** The address is saved and its code is on the way. */
  onSaved: () => void;
  onCancel: () => void;
}

/** Where a person names the address they want to change their email to. */
export function EmailChangeForm({
  change,
  currentEmail,
  waitingEmail,
  onSaved,
  onCancel,
}: EmailChangeFormProps) {
  const form = useForm<NewEmailValues>({
    resolver: zodResolver(newEmailRules(currentEmail)),
    defaultValues: { emailId: waitingEmail ?? '' },
  });
  const isSaving = change.ask.isPending;

  // The button that opened this form is gone: the cursor goes on into its one field.
  useEffect(() => form.setFocus('emailId'), [form]);

  const submit = form.handleSubmit(({ emailId }) =>
    change.ask.mutate(emailId, {
      onSuccess: onSaved,
      onError: (error) => showProblemOnForm(form, error),
    }),
  );

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <ControlledFormField
        control={form.control}
        name="emailId"
        id="profile-new-email"
        label="New email"
        type="email"
        inputMode="email"
        autoComplete="email"
        marksChange={false}
        disabled={isSaving}
        hint="We send a code to this address. Your email changes once you have entered it."
      />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
        <SaveButton saving={isSaving} label="Save and send code" savingLabel="Saving…" />
      </div>
    </form>
  );
}
