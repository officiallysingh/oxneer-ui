'use client';

import { useFormState, useWatch, type UseFormReturn } from 'react-hook-form';

import { ControlledFormField } from '@/components/common/admin/ControlledFormField';
import { FormSection } from '@/components/common/admin/FormSection';

import {
  FIELD_LABELS,
  fieldId,
  type UserFormMode,
  type UserFormValues,
} from '../../_lib/user-form';
import { VerificationMark } from '../VerificationMark';

interface ContactSectionProps {
  form: UseFormReturn<UserFormValues>;
  mode: UserFormMode;
  /** Edit only: how to call the user in a sentence. */
  name?: string;
  /** The viewer may not change contact details. */
  disabled?: boolean;
}

export function ContactSection({ form, mode, name = 'The user', disabled }: ContactSectionProps) {
  const { control } = form;
  const { defaultValues: saved } = useFormState({ control });
  const [emailId, mobileNo] = useWatch({ control, name: ['emailId', 'mobileNo'] });

  const editing = mode === 'edit';
  const savedEmail = saved?.emailId ?? '';
  const emailChanged = editing && emailId.trim() !== savedEmail;
  const savedMobileIsVerified =
    editing && !!saved?.mobileNo && mobileNo === saved.mobileNo && !!saved.mobileNoVerified;

  return (
    <FormSection
      title="Contact"
      description="Where the user receives verification and account messages."
    >
      <ControlledFormField
        control={control}
        name="emailId"
        id={fieldId('emailId')}
        label={FIELD_LABELS.emailId}
        type="email"
        required
        disabled={disabled}
        marksChange={editing}
        autoComplete="email"
        placeholder="name@example.com"
        suffix={
          emailChanged ? (
            <button
              type="button"
              onClick={() => form.resetField('emailId')}
              className="text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Undo
            </button>
          ) : undefined
        }
      >
        {emailChanged && (
          <p
            role="status"
            className="rounded-md border border-warning/35 bg-warning/[0.08] px-3 py-2.5 text-[13px]"
          >
            Was <b>{savedEmail}</b>. {name} is signed out and must verify the new address before
            signing in again.
          </p>
        )}
      </ControlledFormField>
      <ControlledFormField
        control={control}
        name="mobileNo"
        id={fieldId('mobileNo')}
        label={FIELD_LABELS.mobileNo}
        type="tel"
        optional
        disabled={disabled}
        marksChange={editing}
        prefix="+91"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder="9876543210"
        suffix={
          savedMobileIsVerified ? (
            <VerificationMark verified subject="Mobile" variant="pill" />
          ) : undefined
        }
      />
    </FormSection>
  );
}
