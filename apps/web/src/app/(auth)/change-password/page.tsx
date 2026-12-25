import { AuthPage } from '@/components/auth/AuthPage';

import { ChangePassword } from './_components/ChangePassword';

export default function ChangePasswordPage() {
  return (
    <AuthPage
      panelTitle="One more step"
      panelDescription="The password we sent you by email works once. Choose your own, and sign in with it."
      title="Choose your own password"
      description="Your password is still the one from our email. Choose your own; then you sign in with it."
    >
      <ChangePassword />
    </AuthPage>
  );
}
