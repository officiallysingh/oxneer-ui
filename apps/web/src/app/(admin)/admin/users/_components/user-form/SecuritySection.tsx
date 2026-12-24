'use client';

import { Loader2 } from 'lucide-react';
import { Button } from '@oxneer/ui';
import { useFormState, useWatch, type UseFormReturn } from 'react-hook-form';

import { ControlledToggleField } from '@/components/common/admin/ControlledToggleField';
import { FormSection } from '@/components/common/admin/FormSection';
import { SettingRow } from '@/components/common/admin/SettingRow';
import { ToggleField } from '@/components/common/admin/ToggleField';
import { useSession } from '@/hooks/useSession';
import { P } from '@/lib/permissions';

import { FIELD_LABELS, type UserFormValues } from '../../_lib/user-form';

interface SecuritySectionProps {
  form: UseFormReturn<UserFormValues>;
  /** Sends the user a new password. */
  onResetPassword: () => void;
  resetting: boolean;
}

const NOT_YOURS = 'You don’t have the permission to change this.';

/** Sign-in settings of a user who exists. Each switch needs a permission of its own. */
export function EditSecuritySection({ form, onResetPassword, resetting }: SecuritySectionProps) {
  const { can } = useSession();
  const { control } = form;
  const { defaultValues: saved } = useFormState({ control });
  const mobileNo = useWatch({ control, name: 'mobileNo' });

  const isLocked = saved?.accountNonLocked === false;
  const hasMobile = mobileNo.trim() !== '';
  const mobileChanged = mobileNo.trim() !== (saved?.mobileNo ?? '');
  const mayChangeDetails = can(P.users.updateBasic);

  return (
    <FormSection
      title="Sign-in & security"
      description="Control whether and how the user can sign in."
      dense
    >
      <ControlledToggleField
        control={control}
        name="enabled"
        label={FIELD_LABELS.enabled}
        description={
          can(P.users.enableDisable)
            ? 'The user can sign in. When off, they’re signed out and can’t sign in.'
            : NOT_YOURS
        }
        disabled={!can(P.users.enableDisable)}
      />
      {isLocked && (
        <ControlledToggleField
          control={control}
          name="accountNonLocked"
          label={FIELD_LABELS.accountNonLocked}
          description={
            can(P.users.unlock)
              ? 'The account is locked after failed sign-ins. Turn on to let the user sign in again.'
              : NOT_YOURS
          }
          disabled={!can(P.users.unlock)}
        />
      )}
      {hasMobile &&
        (mobileChanged ? (
          <ToggleField
            label={FIELD_LABELS.mobileNoVerified}
            description="A changed number counts as not verified."
            value={false}
            onChange={() => undefined}
            disabled
          />
        ) : (
          <ControlledToggleField
            control={control}
            name="mobileNoVerified"
            label={FIELD_LABELS.mobileNoVerified}
            description={
              mayChangeDetails
                ? 'Turn on once you have confirmed the number with the user.'
                : NOT_YOURS
            }
            disabled={!mayChangeDetails}
          />
        ))}
      <ControlledToggleField
        control={control}
        name="promptChangePassword"
        label={FIELD_LABELS.promptChangePassword}
        description={
          can(P.users.promptPasswordChange)
            ? 'The user must choose a new password at the next sign-in. Turning it on signs them out.'
            : NOT_YOURS
        }
        disabled={!can(P.users.promptPasswordChange)}
      />
      {can(P.users.resetPassword) && (
        <SettingRow
          label="Password reset"
          description="Emails the user a new password, which they change at the next sign-in."
          control={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onResetPassword}
              disabled={resetting}
            >
              {resetting && <Loader2 className="animate-spin" />}
              Reset password
            </Button>
          }
        />
      )}
    </FormSection>
  );
}

/** What a new user starts with. The backend decides the rest, so the form promises nothing else. */
export function NewUserSecuritySection({ form }: { form: UseFormReturn<UserFormValues> }) {
  return (
    <FormSection
      title="Sign-in & security"
      description="A password is emailed to the user. They verify their email and choose their own password at their first sign-in."
      dense
    >
      <ControlledToggleField
        control={form.control}
        name="enabled"
        marksChange={false}
        label={FIELD_LABELS.enabled}
        description="The user can sign in. Turn off to create the account without allowing sign-in yet."
      />
    </FormSection>
  );
}
