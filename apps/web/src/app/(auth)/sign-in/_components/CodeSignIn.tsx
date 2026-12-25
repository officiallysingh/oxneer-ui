'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@oxneer/ui';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { AuthNotice } from '@/components/auth/AuthNotice';
import { CodeEntry } from '@/components/auth/CodeEntry';
import { isAskedTooSoon } from '@/components/auth/code-problems';
import { kindOfLoginName } from '@/components/auth/login-name';
import { useFocusWhenBack } from '@/components/auth/useFocusWhenBack';
import { FormField } from '@/components/common/admin/FormField';
import { TextAction } from '@/components/common/admin/TextAction';

import type { CodeSignIn as CodeSignInState } from '../_hooks/useCodeSignIn';
import { sentenceOfFailedSignIn } from '../_lib/sign-in-errors';

const EMAIL_ONLY = 'Codes are sent by email only. Enter your username or email.';

const codeRequestSchema = z.object({
  loginName: z
    .string()
    .trim()
    .min(1, 'Enter your username or email')
    // The platform sends no SMS: it would refuse the number, so the person is told before asking.
    .refine((loginName) => kindOfLoginName(loginName) !== 'mobile', EMAIL_ONLY),
});

type CodeRequestValues = z.infer<typeof codeRequestSchema>;

interface CodeSignInProps {
  codeSignIn: CodeSignInState;
}

/**
 * Sign-in with a one-time code: the person names their account, the platform mails six digits
 * to its email, and the digits sign them in.
 */
export function CodeSignIn({ codeSignIn }: CodeSignInProps) {
  const { sendCode, signIn, resendSecondsLeft } = codeSignIn;
  /** The login name a code was asked for: the second step is shown for it. */
  const [codeSentFor, setCodeSentFor] = useState<string | null>(null);
  const form = useForm<CodeRequestValues>({
    resolver: zodResolver(codeRequestSchema),
    defaultValues: { loginName: '' },
  });

  function askForCode(loginName: string) {
    signIn.reset();
    sendCode.mutate(loginName, {
      onSuccess: () => setCodeSentFor(loginName),
      // A code is less than a minute old: the person may well have it, so they can type it.
      onError: (error) => {
        if (isAskedTooSoon(error)) setCodeSentFor(loginName);
      },
    });
  }

  function startOver() {
    sendCode.reset();
    signIn.reset();
    form.reset();
    setCodeSentFor(null);
  }

  const failure = sentenceOfFailedSignIn(signIn.error ?? sendCode.error);
  useFocusWhenBack(codeSentFor === null, () => form.setFocus('loginName'));

  if (codeSentFor === null) {
    return (
      <form
        onSubmit={form.handleSubmit(({ loginName }) => askForCode(loginName))}
        noValidate
        className="space-y-4"
      >
        {failure && <AuthNotice tone="error">{failure}</AuthNotice>}
        <Controller
          control={form.control}
          name="loginName"
          render={({ field, fieldState }) => (
            <FormField
              id="sign-in-code-login-name"
              inputRef={field.ref}
              label="Username or email"
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              hint="We send a six-digit code to the email of your account."
              autoComplete="username"
              disabled={sendCode.isPending}
            />
          )}
        />
        <Button
          type="submit"
          className="h-11 w-full text-base font-medium"
          disabled={sendCode.isPending}
        >
          {sendCode.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
          {sendCode.isPending ? 'Sending…' : 'Send code'}
        </Button>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      {/* The same sentence for every login name: it must not tell whether an account exists. */}
      <AuthNotice tone="info">
        If <span className="font-medium break-all">{codeSentFor}</span> has an account, a code is on
        its way to its email.
      </AuthNotice>
      <CodeEntry
        id="sign-in-code"
        error={failure}
        submitLabel="Sign in"
        busyLabel="Signing in…"
        isBusy={signIn.isPending || signIn.isSuccess}
        onSubmit={(code) => signIn.mutateAsync({ username: codeSentFor, code })}
        onResend={() => askForCode(codeSentFor)}
        isResending={sendCode.isPending}
        resendSecondsLeft={resendSecondsLeft}
      />
      <p className="text-center">
        <TextAction tone="muted" onClick={startOver}>
          Use another username or email
        </TextAction>
      </p>
    </div>
  );
}
