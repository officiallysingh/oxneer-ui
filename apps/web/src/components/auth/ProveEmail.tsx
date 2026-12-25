'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { EmailProof } from '@oxneer/api';
import { Button } from '@oxneer/ui';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { FormField } from '@/components/common/admin/FormField';
import { TextAction } from '@/components/common/admin/TextAction';

import { AuthNotice } from './AuthNotice';
import { CodeEntry } from './CodeEntry';
import { isAskedTooSoon, sentenceOfFailedCode } from './code-problems';
import { kindOfLoginName } from './login-name';
import { useEmailProof } from './useEmailProof';
import { useFocusWhenBack } from './useFocusWhenBack';

interface ProveEmailProps {
  /** The email when the screen knows it already. The person can still change it. */
  initialEmail?: string;
  /** Said when the field holds no email: whose email is asked for. */
  missingEmailMessage: string;
  /** The code was right. With a ticket the email has no account yet; without, it is an account's and verified now. */
  onProven: (email: string, proof: EmailProof) => void;
}

/**
 * Two steps that prove an email: the person names it and asks for a code, then types the six
 * digits of the mail. The verification screen and the sign-up start with it.
 */
export function ProveEmail({ initialEmail = '', missingEmailMessage, onProven }: ProveEmailProps) {
  const { sendCode, verify, resendSecondsLeft } = useEmailProof();
  /** The email a code was asked for: the second step is shown for it. */
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null);

  const emailSchema = z.object({
    email: z
      .string()
      .trim()
      .refine((email) => kindOfLoginName(email) === 'email', missingEmailMessage),
  });
  const form = useForm<z.infer<typeof emailSchema>>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: initialEmail },
  });

  function askForCode(email: string) {
    verify.reset();
    sendCode.mutate(email, {
      onSuccess: () => setCodeSentTo(email),
      // A code is less than a minute old: the person may well have it, so they can type it.
      onError: (error) => {
        if (isAskedTooSoon(error)) setCodeSentTo(email);
      },
    });
  }

  function nameAnotherEmail() {
    sendCode.reset();
    verify.reset();
    setCodeSentTo(null);
  }

  const failure = sentenceOfFailedCode(verify.error ?? sendCode.error);
  useFocusWhenBack(codeSentTo === null, () => form.setFocus('email'));

  if (codeSentTo === null) {
    return (
      <form
        onSubmit={form.handleSubmit(({ email }) => askForCode(email))}
        noValidate
        className="space-y-4"
      >
        {failure && <AuthNotice tone="error">{failure}</AuthNotice>}
        <Controller
          control={form.control}
          name="email"
          render={({ field, fieldState }) => (
            <FormField
              id="prove-email"
              inputRef={field.ref}
              label="Email"
              type="email"
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              hint="We send a six-digit code to this address."
              autoComplete="email"
              inputMode="email"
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
      <AuthNotice tone="info">
        A code is on its way to <span className="font-medium break-all">{codeSentTo}</span>.
      </AuthNotice>
      <CodeEntry
        id="prove-email-code"
        error={failure}
        submitLabel="Verify email"
        busyLabel="Verifying…"
        isBusy={verify.isPending || verify.isSuccess}
        onSubmit={async (code) =>
          onProven(codeSentTo, await verify.mutateAsync({ email: codeSentTo, code }))
        }
        onResend={() => askForCode(codeSentTo)}
        isResending={sendCode.isPending}
        resendSecondsLeft={resendSecondsLeft}
      />
      <p className="text-center">
        <TextAction tone="muted" onClick={nameAnotherEmail}>
          Use another email
        </TextAction>
      </p>
    </div>
  );
}
