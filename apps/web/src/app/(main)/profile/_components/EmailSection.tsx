import type { SessionInfo } from '@oxneer/api';

import { FormField } from '@/components/common/admin/FormField';
import { FormSection } from '@/components/common/admin/FormSection';

/** The email of the account: where its codes and its mail go. */
export function EmailSection({ user }: { user: SessionInfo }) {
  return (
    <FormSection
      id="email"
      title="Email"
      description="You sign in with it, and the codes and messages of Oxneer go to it."
    >
      <FormField id="profile-email" label="Email" type="email" value={user.emailId} readOnly />
    </FormSection>
  );
}
