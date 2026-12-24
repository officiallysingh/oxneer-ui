'use client';

import type { SessionInfo } from '@oxneer/api';
import { Button } from '@oxneer/ui';
import { useWatch } from 'react-hook-form';

import { ControlledFormField } from '@/components/common/admin/ControlledFormField';
import { FormField } from '@/components/common/admin/FormField';
import { FormSection } from '@/components/common/admin/FormSection';
import { SaveButton } from '@/components/common/admin/SaveButton';

import { useProfileForm } from '../_hooks/useProfileForm';
import { initialsOf } from '../_lib/profile-form';
import { PictureField } from './PictureField';

/** A person's name, picture and mobile number. The username is shown and never changes. */
export function ProfileDetailsForm({ user }: { user: SessionInfo }) {
  const { form, submit, discard, isSaving } = useProfileForm(user);
  const { control } = form;
  const { isDirty } = form.formState;
  const [firstName, lastName] = useWatch({ control, name: ['firstName', 'lastName'] });

  return (
    <form noValidate onSubmit={submit}>
      <FormSection
        id="details"
        title="Details"
        description="Your name and picture, as others see them on Oxneer."
      >
        <PictureField
          form={form}
          savedAddress={user.profilePictureUrl}
          fallbackText={initialsOf(firstName, lastName)}
          disabled={isSaving}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <ControlledFormField
            control={control}
            name="firstName"
            id="profile-first-name"
            label="First name"
            required
            disabled={isSaving}
            autoComplete="given-name"
          />
          <ControlledFormField
            control={control}
            name="lastName"
            id="profile-last-name"
            label="Last name"
            required
            disabled={isSaving}
            autoComplete="family-name"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="profile-username"
            label="Username"
            value={user.username}
            readOnly
            prefix="@"
            hint="A username never changes."
          />
          <ControlledFormField
            control={control}
            name="mobileNo"
            id="profile-mobile"
            label="Mobile number"
            optional={!user.mobileNo}
            disabled={isSaving}
            prefix="+91"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            autoComplete="tel-national"
          />
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={discard} disabled={isSaving || !isDirty}>
            Discard
          </Button>
          <SaveButton saving={isSaving} label="Save changes" disabled={!isDirty} />
        </div>
      </FormSection>
    </form>
  );
}
