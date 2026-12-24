'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@oxneer/ui';

import { FormErrorSummary } from '@/components/common/admin/FormErrorSummary';
import { SaveButton } from '@/components/common/admin/SaveButton';
import { StickyActionBar } from '@/components/common/admin/StickyActionBar';
import { useSession } from '@/hooks/useSession';

import { useUserCreation } from '../../_hooks/useUserCreation';
import { fieldId, orderedErrors } from '../../_lib/user-form';
import { AccessSection } from './AccessSection';
import { ContactSection } from './ContactSection';
import { ProfileSection } from './ProfileSection';
import { NewUserSecuritySection } from './SecuritySection';
import { UserFormStatus } from './UserFormStatus';

const USERS_PATH = '/admin/users';

/** The form that creates a user. It sends only what the creation takes. */
export function UserCreateForm() {
  const router = useRouter();
  const { viewer } = useSession();
  const creation = useUserCreation({
    onCreated: (then) => {
      if (then === 'list') return router.push(USERS_PATH);
      document.getElementById(fieldId('firstName'))?.focus();
    },
  });

  const { form, creating } = creation;
  const { errors, isSubmitted } = form.formState;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void creation.create('list');
      }}
      className="flex flex-col gap-5"
    >
      <FormErrorSummary
        errors={isSubmitted ? orderedErrors(errors) : []}
        action="to create this user"
      />

      <ProfileSection
        form={form}
        mode="create"
        usernameAvailability={creation.usernameAvailability}
      />
      <ContactSection form={form} mode="create" />
      {viewer.canGiveAccess && <AccessSection form={form} marksChange={false} />}
      <NewUserSecuritySection form={form} />

      <StickyActionBar
        status={<UserFormStatus control={form.control} whenUnchanged="Ready to create" />}
      >
        <Button type="button" variant="ghost" asChild>
          <Link href={USERS_PATH}>Cancel</Link>
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => void creation.create('another')}
          disabled={creating !== null}
        >
          {creating === 'another' ? 'Creating…' : 'Create & add another'}
        </Button>
        <SaveButton
          saving={creating === 'list'}
          label="Create user"
          savingLabel="Creating…"
          disabled={creating !== null}
        />
      </StickyActionBar>
    </form>
  );
}
