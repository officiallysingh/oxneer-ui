'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { isApiProblem } from '@oxneer/api';
import { Button } from '@oxneer/ui';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { AuthNotice } from '@/components/auth/AuthNotice';
import { CodeEntry } from '@/components/auth/CodeEntry';
import { isAskedTooSoon, sentenceOfFailedCode } from '@/components/auth/code-problems';
import { PasswordField } from '@/components/auth/PasswordField';
import { useFocusWhenBack } from '@/components/auth/useFocusWhenBack';
import { ControlledFormField } from '@/components/common/admin/ControlledFormField';
import { TextAction } from '@/components/common/admin/TextAction';
import { showProblemOnForm } from '@/lib/forms/show-problem';
import { PASSWORD_ERROR, PASSWORD_PATTERN, PASSWORD_RULES } from '@/lib/validation';

import { usePasswordRecovery } from '../_hooks/usePasswordRecovery';

/** The platform's one answer to every login name. Shown as it came; this is for when none came. */
const CODE_ANSWER =
  'If this username or email has an account, a code to set a new password was sent to its email';

const loginNameRules = z.object({
  loginName: z.string().trim().min(1, 'Enter your email or username'),
});
const newPasswordRules = z.object({
  newPassword: z.string().min(1, 'Choose a new password').regex(PASSWORD_PATTERN, PASSWORD_ERROR),
});

/** A value the platform refused by its rule: told at the field, and no attempt at the code. */
function isRefusedValue(error: unknown): boolean {
  return isApiProblem(error) && error.is('method-argument-not-valid-exception');
}

/**
 * A person who forgot their password sets a new one with a code sent to their email. The screen
 * never says whether an account exists, and behaves the same for whatever is typed.
 */
export function ForgotPassword() {
  const { sendCode, recover, resendSecondsLeft } = usePasswordRecovery();
  /** The login name a code was asked for: the second step is shown for it. */
  const [codeAskedFor, setCodeAskedFor] = useState<string | null>(null);
  const loginNameForm = useForm({
    resolver: zodResolver(loginNameRules),
    defaultValues: { loginName: '' },
  });
  const passwordForm = useForm({
    resolver: zodResolver(newPasswordRules),
    defaultValues: { newPassword: '' },
  });

  function askForCode(loginName: string) {
    recover.reset();
    sendCode.mutate(loginName, {
      onSuccess: () => setCodeAskedFor(loginName),
      // A code is less than a minute old: the person may well have it, so they can type it.
      onError: (error) => {
        if (isAskedTooSoon(error)) setCodeAskedFor(loginName);
        else if (isRefusedValue(error)) showProblemOnForm(loginNameForm, error);
      },
    });
  }

  /** Resolves when nothing was tried at the code; rejects when the code was refused. */
  async function setNewPassword(loginName: string, code: string) {
    const passesTheRule = await passwordForm.trigger();
    if (!passesTheRule) return passwordForm.setFocus('newPassword');
    try {
      await recover.mutateAsync({ loginName, code, ...passwordForm.getValues() });
    } catch (error) {
      if (!isRefusedValue(error)) throw error;
      showProblemOnForm(passwordForm, error);
    }
  }

  function giveAnotherLoginName() {
    sendCode.reset();
    recover.reset();
    setCodeAskedFor(null);
  }

  const failed = recover.error ?? sendCode.error;
  const failure = isRefusedValue(failed) ? null : sentenceOfFailedCode(failed);
  const isAsking = sendCode.isPending;
  useFocusWhenBack(codeAskedFor === null, () => loginNameForm.setFocus('loginName'));

  if (codeAskedFor === null) {
    return (
      <form
        onSubmit={loginNameForm.handleSubmit(({ loginName }) => askForCode(loginName))}
        noValidate
        className="space-y-4"
      >
        {failure && <AuthNotice tone="error">{failure}</AuthNotice>}
        <ControlledFormField
          control={loginNameForm.control}
          name="loginName"
          id="forgot-password-login-name"
          label="Email or username"
          autoComplete="username"
          marksChange={false}
          hint="The code goes to the email of the account. None goes to a mobile number."
          disabled={isAsking}
        />
        <Button type="submit" className="h-11 w-full text-base font-medium" disabled={isAsking}>
          {isAsking && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
          {isAsking ? 'Sending…' : 'Send code'}
        </Button>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      <AuthNotice tone="info">{sendCode.data || CODE_ANSWER}.</AuthNotice>
      <CodeEntry
        id="forgot-password-code"
        error={failure}
        submitLabel="Set new password"
        busyLabel="Setting your password…"
        isBusy={recover.isPending || recover.isSuccess}
        onSubmit={(code) => setNewPassword(codeAskedFor, code)}
        onResend={() => askForCode(codeAskedFor)}
        isResending={isAsking}
        resendSecondsLeft={resendSecondsLeft}
      >
        <PasswordField
          control={passwordForm.control}
          name="newPassword"
          id="forgot-password-new-password"
          label="New password"
          autoComplete="new-password"
          hint={PASSWORD_RULES}
          disabled={recover.isPending || recover.isSuccess}
        />
      </CodeEntry>
      <p className="text-center">
        <TextAction tone="muted" onClick={giveAnotherLoginName}>
          Use another email or username
        </TextAction>
      </p>
    </div>
  );
}
