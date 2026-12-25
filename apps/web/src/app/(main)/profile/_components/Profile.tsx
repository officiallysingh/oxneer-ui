'use client';

import PageHeader from '@/components/common/admin/PageHeader';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { BankAccountsCard } from '@/components/common/bank';

import { useOwnProfile } from '../_hooks/useOwnProfile';
import { displayNameOf } from '../_lib/profile-form';
import { EmailSection } from './EmailSection';
import { PasswordSection } from './PasswordSection';
import { ProfileDetailsForm } from './ProfileDetailsForm';
import { ProfileSkeleton } from './ProfileSkeleton';

const WHAT_IS_HERE = 'Your details, your sign-in and your bank accounts.';

/** A person's own account, under their name: their details, their sign-in and their bank accounts. */
export function Profile() {
  const profile = useOwnProfile();

  if (profile.problem) {
    return (
      <>
        <PageHeader title="Your profile" description={WHAT_IS_HERE} />
        <ProblemState problem={profile.problem} what="profile" onRetry={profile.retry} />
      </>
    );
  }
  if (!profile.user) return <ProfileSkeleton />;

  return (
    <>
      <PageHeader title={displayNameOf(profile.user)} description={WHAT_IS_HERE} />
      <div className="space-y-4">
        <ProfileDetailsForm user={profile.user} />
        <EmailSection user={profile.user} />
        <PasswordSection />
        <BankAccountsCard />
      </div>
    </>
  );
}
