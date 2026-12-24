import { AuthPage } from '@/components/auth/AuthPage';

import { ChangePassword } from './_components/ChangePassword';

export default function ChangePasswordPage() {
  return (
    <AuthPage
      panelTitle="One more step"
      panelDescription="The password we sent you by email works once. Choose your own, and sign in with it."
      title="Choose your own password"
      description="You signed in with the password from our email. Choose your own before you go on; then you sign in with it."
    >
      <ChangePassword />
    </AuthPage>
  );
}
