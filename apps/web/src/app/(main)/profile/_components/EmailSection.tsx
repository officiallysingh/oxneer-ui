'use client';

import type { SessionInfo } from '@oxneer/api';
import { Button } from '@oxneer/ui';
import { useRef, useState } from 'react';

import { FormField } from '@/components/common/admin/FormField';
import { FormSection } from '@/components/common/admin/FormSection';
import { useFocusWhenBack } from '@/components/auth/useFocusWhenBack';

import { useEmailChange } from '../_hooks/useEmailChange';
import { EmailChangeForm } from './EmailChangeForm';
import { PendingEmailChange } from './PendingEmailChange';

/**
 * The email of the account, and its change: the new address waits until the person has entered
 * the code that was mailed to it. Until then the account's email is the one shown.
 */
export function EmailSection({ user }: { user: SessionInfo }) {
  const change = useEmailChange(user);
  const [isNamingAddress, setIsNamingAddress] = useState(false);
  /** The change was asked for in this visit, and not found waiting when the page opened. */
  const [justAsked, setJustAsked] = useState(false);
  const waitingEmail = user.pendingEmailId ?? null;
  const changeButton = useRef<HTMLButtonElement>(null);
  const offersTheChange = !isNamingAddress && !waitingEmail;
  // After "Cancel" and after a withdrawn change the cursor is back where the change starts.
  useFocusWhenBack(offersTheChange, () => changeButton.current?.focus());

  return (
    <FormSection
      id="email"
      title="Email"
      description="You sign in with it, and the codes and messages of Oxneer go to it."
    >
      <FormField id="profile-email" label="Email" type="email" value={user.emailId} readOnly />

      {isNamingAddress && (
        <EmailChangeForm
          change={change}
          currentEmail={user.emailId}
          waitingEmail={waitingEmail}
          onSaved={() => {
            setJustAsked(true);
            setIsNamingAddress(false);
          }}
          onCancel={() => setIsNamingAddress(false)}
        />
      )}
      {!isNamingAddress && waitingEmail && (
        <PendingEmailChange
          change={change}
          waitingEmail={waitingEmail}
          justAsked={justAsked}
          onUseAnotherAddress={() => setIsNamingAddress(true)}
        />
      )}
      {offersTheChange && (
        <div>
          <Button
            ref={changeButton}
            type="button"
            variant="outline"
            onClick={() => setIsNamingAddress(true)}
          >
            Change email
          </Button>
        </div>
      )}
    </FormSection>
  );
}
