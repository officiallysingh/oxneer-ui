'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { isApiProblem } from '@oxneer/api';
import { Button } from '@oxneer/ui';
import { AlertCircle, Eye, EyeOff, Info, Loader2 } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { isEmailNotVerified, sentenceOfRefusedSignIn } from '@/components/auth/sign-in-refusal';
import { FormField } from '@/components/common/admin/FormField';
import { useSession } from '@/hooks/useSession';
import { isRoutedProblem } from '@/lib/problem-routing';
import { takeSignInNotice } from '@/lib/query-client';
import { afterSignInPath, CALLBACK_PARAM } from '@/lib/routes';

import { SessionNotKept, useSignIn } from '../_hooks/useSignIn';

const signInSchema = z.object({
  username: z.string().trim().min(1, 'Enter your username, email or mobile number'),
  password: z.string().min(1, 'Enter your password'),
});

type SignInValues = z.infer<typeof signInSchema>;

const UNEXPECTED = 'Sign-in failed. Try again.';

/**
 * What the form says about a sign-in that did not work. Nothing for an unverified email: the
 * person is on the way to the verification screen, which says it.
 */
function refusalOf(error: unknown): string | null {
  if (error === null || isRoutedProblem(error) || isEmailNotVerified(error)) return null;
  if (isApiProblem(error)) return sentenceOfRefusedSignIn(error);
  return error instanceof SessionNotKept ? error.message : UNEXPECTED;
}

/** Sign-in with a password. */
export function SignInForm() {
  const router = useRouter();
  const callbackUrl = useSearchParams().get(CALLBACK_PARAM);
  const { user } = useSession();
  const signIn = useSignIn(callbackUrl);
  const [notice, setNotice] = useState<string | null>(null);
  const [showsPassword, setShowsPassword] = useState(false);
  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { username: '', password: '' },
  });

  // Why the last session ended, left by whichever call met the 401. Shown once: taking it removes
  // it. React runs an effect twice in development, and the second run, which finds nothing, must
  // not wipe what the first one took.
  useEffect(() => {
    const reason = takeSignInNotice();
    // The reason is in sessionStorage, which only the browser has: it can be read after hydration only.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (reason) setNotice(reason);
  }, []);

  // Someone who is signed in has nothing to do here.
  useEffect(() => {
    if (user) router.replace(afterSignInPath(user, callbackUrl));
  }, [user, callbackUrl, router]);

  const refusal = refusalOf(signIn.error);
  const isBusy = signIn.isPending || signIn.isSuccess;

  return (
    <form
      onSubmit={form.handleSubmit((values) => signIn.mutate(values))}
      noValidate
      className="space-y-4"
    >
      {notice && !refusal && (
        <div className="flex items-start gap-2.5 rounded-lg border border-info/30 bg-info/10 px-4 py-3 text-sm text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden />
          <span>{notice}</span>
        </div>
      )}
      {refusal && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>{refusal}</span>
        </div>
      )}

      <Controller
        control={form.control}
        name="username"
        render={({ field, fieldState }) => (
          <FormField
            id="sign-in-username"
            label="Username, email or mobile number"
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            autoComplete="username"
            disabled={isBusy}
          />
        )}
      />
      <Controller
        control={form.control}
        name="password"
        render={({ field, fieldState }) => (
          <FormField
            id="sign-in-password"
            label="Password"
            type={showsPassword ? 'text' : 'password'}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            autoComplete="current-password"
            disabled={isBusy}
            suffix={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setShowsPassword((shown) => !shown)}
                aria-label={showsPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showsPassword}
              >
                {showsPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden />
                )}
              </Button>
            }
          />
        )}
      />

      <Button type="submit" className="h-11 w-full text-base font-medium" disabled={isBusy}>
        {isBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
        {isBusy ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
