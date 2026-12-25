'use client';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@oxneer/ui';

import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm';
import { useOwnPasswordChange } from '@/components/auth/useOwnPasswordChange';

import { PROFILE_PATH } from '../_hooks/useOwnProfile';

const CURRENT_PASSWORD = 'Current password';

/** The form lives only while the dialog is open: what was typed is gone when it closes. */
function PasswordChange() {
  const change = useOwnPasswordChange(CURRENT_PASSWORD, PROFILE_PATH);

  return (
    <ChangePasswordForm
      change={change}
      currentPasswordLabel={CURRENT_PASSWORD}
      id="profile-password"
    />
  );
}

interface PasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * A person changes their password from the profile. The change signs them out everywhere, this
 * browser too: the dialog says so before they confirm.
 */
export function PasswordDialog({ open, onOpenChange }: PasswordDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>
            After the change you are signed out everywhere, here too, and sign in with the new
            password.
          </DialogDescription>
        </DialogHeader>
        {open && <PasswordChange />}
      </DialogContent>
    </Dialog>
  );
}
