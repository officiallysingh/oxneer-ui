import { AuthPage, AuthPageLink } from '@/components/auth/AuthPage';
import { ROUTES } from '@/lib/routes';

import { ForgotPassword } from './_components/ForgotPassword';

export default function ForgotPasswordPage() {
  return (
    <AuthPage
      panelTitle="Back into your account"
      panelDescription="Set a new password with a code we send to the email of your account."
      title="Forgot your password?"
      description="We send a code to your email. With it you set a new password."
      footer={
        <AuthPageLink lead="Remembered it?" href={ROUTES.signIn}>
          Sign in
        </AuthPageLink>
      }
    >
      <ForgotPassword />
    </AuthPage>
  );
}
