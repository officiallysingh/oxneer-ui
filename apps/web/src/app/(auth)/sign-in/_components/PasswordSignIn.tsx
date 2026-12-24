'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@oxneer/ui';
import { Loader2 } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { AUTH_ROUTES } from '@/components/auth/auth-routes';
import { AuthNotice } from '@/components/auth/AuthNotice';
import { AuthPageLink } from '@/components/auth/AuthPage';
import { PasswordField } from '@/components/auth/PasswordField';
import { FormField } from '@/components/common/admin/FormField';

import type { PasswordSignIn as PasswordSignInState } from '../_hooks/useSignIn';
import { sentenceOfFailedSignIn } from '../_lib/sign-in-errors';

const passwordSignInSchema = z.object({
  username: z.string().trim().min(1, 'Enter your username, email or mobile number'),
  password: z.string().min(1, 'Enter your password'),
});

type PasswordSignInValues = z.infer<typeof passwordSignInSchema>;

interface PasswordSignInProps {
  signIn: PasswordSignInState;
}

/** Sign-in with a login name and a password. */
export function PasswordSignIn({ signIn }: PasswordSignInProps) {
  const form = useForm<PasswordSignInValues>({
    resolver: zodResolver(passwordSignInSchema),
    defaultValues: { username: '', password: '' },
  });

  const refusal = sentenceOfFailedSignIn(signIn.error);
  const isBusy = signIn.isPending || signIn.isSuccess;

  return (
    <form
      onSubmit={form.handleSubmit((values) => signIn.mutate(values))}
      noValidate
      className="space-y-4"
    >
      {refusal && <AuthNotice tone="error">{refusal}</AuthNotice>}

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
      <PasswordField
        control={form.control}
        name="password"
        id="sign-in-password"
        label="Password"
        autoComplete="current-password"
        disabled={isBusy}
      />
      <p className="text-right text-sm">
        <AuthPageLink href={AUTH_ROUTES.forgotPassword}>Forgot password?</AuthPageLink>
      </p>

      <Button type="submit" className="h-11 w-full text-base font-medium" disabled={isBusy}>
        {isBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
        {isBusy ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
