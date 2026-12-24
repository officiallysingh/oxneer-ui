'use client';

import { useController, useWatch, type UseFormReturn } from 'react-hook-form';

import { AvatarUpload } from '@/components/common/admin/AvatarUpload';
import { ControlledFormField } from '@/components/common/admin/ControlledFormField';
import { FormSection } from '@/components/common/admin/FormSection';
import type { NameAvailability } from '@/hooks/admin';

import {
  FIELD_LABELS,
  fieldId,
  type UserFormMode,
  type UserFormValues,
} from '../../_lib/user-form';
import { UsernameField } from './UsernameField';

interface ProfileSectionProps {
  form: UseFormReturn<UserFormValues>;
  mode: UserFormMode;
  /** The picture the backend keeps for the user (`profilePictureUrl`), when there is one. */
  savedPictureAddress?: string | null;
  /** Create only. */
  usernameAvailability?: NameAvailability;
  /** The viewer may not change names and pictures. */
  disabled?: boolean;
}

function initialsOf(firstName: string, lastName: string): string | undefined {
  return `${firstName.trim()[0] ?? ''}${lastName.trim()[0] ?? ''}`.toUpperCase() || undefined;
}

export function ProfileSection({
  form,
  mode,
  savedPictureAddress,
  usernameAvailability = 'idle',
  disabled,
}: ProfileSectionProps) {
  const { control } = form;
  const [firstName, lastName] = useWatch({ control, name: ['firstName', 'lastName'] });
  const marksChange = mode === 'edit';

  return (
    <FormSection
      title="Profile"
      description={
        mode === 'create'
          ? 'Name and username shown across the app.'
          : 'Name and photo shown across the app.'
      }
    >
      <PictureField
        form={form}
        savedAddress={savedPictureAddress}
        fallbackText={initialsOf(firstName, lastName)}
        disabled={disabled}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <ControlledFormField
          control={control}
          name="firstName"
          id={fieldId('firstName')}
          label={FIELD_LABELS.firstName}
          required
          disabled={disabled}
          marksChange={marksChange}
          autoComplete="given-name"
          placeholder="Rajveer"
        />
        <ControlledFormField
          control={control}
          name="lastName"
          id={fieldId('lastName')}
          label={FIELD_LABELS.lastName}
          required
          disabled={disabled}
          marksChange={marksChange}
          autoComplete="family-name"
          placeholder="Singh"
        />
      </div>
      {mode === 'create' ? (
        <UsernameField form={form} availability={usernameAvailability} />
      ) : (
        <ControlledFormField
          control={control}
          name="username"
          id={fieldId('username')}
          label={FIELD_LABELS.username}
          readOnly
          prefix="@"
          hint="Usernames can’t be changed after the account is created."
        />
      )}
    </FormSection>
  );
}

interface PictureFieldProps {
  form: UseFormReturn<UserFormValues>;
  savedAddress?: string | null;
  fallbackText?: string;
  disabled?: boolean;
}

/**
 * The form's picture is null while the saved one stays, an empty text once it is taken away, and
 * a data URL when a new one is chosen.
 */
function PictureField({ form, savedAddress, fallbackText, disabled }: PictureFieldProps) {
  const { field, fieldState } = useController({ control: form.control, name: 'profilePicture' });
  const isTakenAway = field.value === '';

  const takeAway = () => {
    if (savedAddress) return field.onChange('');
    // Nothing is saved, so a picture chosen here is simply dropped again.
    form.resetField('profilePicture');
  };

  return (
    <AvatarUpload
      value={field.value || null}
      savedAddress={isTakenAway ? null : savedAddress}
      onChange={(dataUrl) => (dataUrl ? field.onChange(dataUrl) : takeAway())}
      fallbackText={fallbackText}
      error={fieldState.error?.message}
      disabled={disabled}
    />
  );
}
