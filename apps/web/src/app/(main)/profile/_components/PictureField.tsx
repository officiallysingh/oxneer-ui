'use client';

import { useController, type UseFormReturn } from 'react-hook-form';

import { AvatarUpload } from '@/components/common/admin/AvatarUpload';

import type { ProfileValues } from '../_lib/profile-form';

interface PictureFieldProps {
  form: UseFormReturn<ProfileValues>;
  /** The picture the backend keeps (`profilePictureUrl`), when there is one. */
  savedAddress?: string | null;
  fallbackText?: string;
  disabled?: boolean;
}

/**
 * The form's picture is null while the saved one stays, an empty text once it is taken away, and
 * a data URL when a new one is chosen. The picker makes a large picture fit the 100 KB the
 * backend takes; what the backend still refuses is said here, in its sentence.
 */
export function PictureField({ form, savedAddress, fallbackText, disabled }: PictureFieldProps) {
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
