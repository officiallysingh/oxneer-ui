'use client';

import { Button } from '@oxneer/ui';
import { useState } from 'react';

import { FormSection } from '@/components/common/admin/FormSection';

import { PasswordDialog } from './PasswordDialog';

/** The way to the change of the password. The password itself is never shown. */
export function PasswordSection() {
  const [isChanging, setIsChanging] = useState(false);

  return (
    <FormSection
      id="password"
      title="Password"
      description="Changing it signs you out everywhere. You then sign in with the new one."
    >
      <div>
        <Button type="button" variant="outline" onClick={() => setIsChanging(true)}>
          Change password
        </Button>
      </div>
      <PasswordDialog open={isChanging} onOpenChange={setIsChanging} />
    </FormSection>
  );
}
