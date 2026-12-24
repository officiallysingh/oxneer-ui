'use client';

import { Button } from '@oxneer/ui';
import { Check, Loader2 } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { useController, type Control } from 'react-hook-form';

import { ControlledFormField } from '@/components/common/admin/ControlledFormField';
import { FormField } from '@/components/common/admin/FormField';
import { TextAction } from '@/components/common/admin/TextAction';
import { PASSWORD_RULES, USERNAME_RULES } from '@/lib/validation';

import { PasswordField } from './PasswordField';
import {
  sentenceOfAvailability,
  type AvailabilityState,
  type CheckedField as CheckedFieldName,
  type ProvenEmail,
  type RegistrationValues,
} from './registration-form';
import { useRegistration } from './useRegistration';

interface SignUpDetailsFormProps {
  /** The email, proven by its code or by Google. It is shown and cannot be changed here. */
  proof: ProvenEmail;
  initialValues?: Partial<RegistrationValues>;
  /** The picture Google has of the person, as a data URL. They can leave it out. */
  picture?: string | null;
  callbackUrl: string | null;
  onProofExpired: (typed: RegistrationValues) => void;
}

/**
 * The last step of a sign-up: names, username, password and an optional mobile number, for an
 * email that is proven. Creates the account and signs the person in.
 */
export function SignUpDetailsForm({
  proof,
  initialValues,
  picture = null,
  callbackUrl,
  onProofExpired,
}: SignUpDetailsFormProps) {
  const [leavesPictureOut, setLeavesPictureOut] = useState(false);
  const profilePicture = leavesPictureOut ? null : picture;
  const { form, availability, submit, isBusy } = useRegistration({
    proof,
    initialValues,
    profilePicture,
    callbackUrl,
    onProofExpired,
  });
  const { control } = form;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {profilePicture && (
        <div className="flex items-center gap-3">
          {/* A data URL: there is nothing for the image optimizer to fetch. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={profilePicture}
            alt="Your picture from Google"
            className="h-12 w-12 shrink-0 rounded-full border border-border object-cover"
          />
          <div className="text-sm">
            <p className="text-foreground">Your picture from Google</p>
            <TextAction tone="muted" onClick={() => setLeavesPictureOut(true)} disabled={isBusy}>
              Remove picture
            </TextAction>
          </div>
        </div>
      )}
      <FormField
        id="sign-up-email"
        label="Email"
        value={proof.email}
        readOnly
        hint="Verified. You sign in with it, or with your username."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <ControlledFormField
          control={control}
          name="firstName"
          id="sign-up-first-name"
          label="First name"
          autoComplete="given-name"
          marksChange={false}
          disabled={isBusy}
        />
        <ControlledFormField
          control={control}
          name="lastName"
          id="sign-up-last-name"
          label="Last name"
          autoComplete="family-name"
          marksChange={false}
          disabled={isBusy}
        />
      </div>
      <CheckedField
        control={control}
        name="username"
        availability={availability.username}
        id="sign-up-username"
        label="Username"
        prefix="@"
        autoComplete="username"
        tip={USERNAME_RULES}
        hint="Lowercase letters and digits. It can’t be changed later."
        disabled={isBusy}
      />
      <CheckedField
        control={control}
        name="mobileNo"
        availability={availability.mobileNo}
        id="sign-up-mobile"
        label="Mobile number"
        optional
        prefix="+91"
        autoComplete="tel-national"
        inputMode="numeric"
        maxLength={10}
        disabled={isBusy}
      />
      <PasswordField
        control={control}
        name="password"
        id="sign-up-password"
        label="Password"
        autoComplete="new-password"
        hint={PASSWORD_RULES}
        disabled={isBusy}
      />

      <Button type="submit" className="h-11 w-full text-base font-medium" disabled={isBusy}>
        {isBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
        {isBusy ? 'Creating your account…' : 'Create account'}
      </Button>
    </form>
  );
}

interface CheckedFieldProps extends Omit<
  ComponentProps<typeof FormField>,
  'value' | 'onChange' | 'onBlur' | 'error' | 'suffix' | 'inputRef'
> {
  control: Control<RegistrationValues>;
  name: CheckedFieldName;
  availability: AvailabilityState;
}

/** A field whose value nobody else may have: it says so while the person types. */
function CheckedField({ control, name, availability, ...fieldProps }: CheckedFieldProps) {
  const { field, fieldState } = useController({ control, name });
  const notFree = sentenceOfAvailability(name, availability);

  return (
    <FormField
      {...fieldProps}
      value={field.value}
      onChange={field.onChange}
      onBlur={field.onBlur}
      inputRef={field.ref}
      error={fieldState.error?.message ?? notFree ?? undefined}
      suffix={<AvailabilityMark availability={availability} label={fieldProps.label} />}
    />
  );
}

function AvailabilityMark({
  availability,
  label,
}: {
  availability: AvailabilityState;
  label: string;
}) {
  if (availability === 'checking') {
    return (
      <Loader2
        className="h-3.5 w-3.5 animate-spin text-muted-foreground"
        role="img"
        aria-label={`Checking the ${label.toLowerCase()}`}
      />
    );
  }
  if (availability === 'free') {
    return (
      <Check className="h-4 w-4 text-success" role="img" aria-label={`${label} is available`} />
    );
  }
  return null;
}
