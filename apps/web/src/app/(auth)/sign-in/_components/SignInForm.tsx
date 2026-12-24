'use client';

import { Button } from '@oxneer/ui';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { AuthNotice } from '@/components/auth/AuthNotice';
import { useSession } from '@/hooks/useSession';
import { takeSignInNotice } from '@/lib/query-client';
import { afterSignInPath, CALLBACK_PARAM } from '@/lib/routes';

import { useCodeSignIn } from '../_hooks/useCodeSignIn';
import { useSignIn } from '../_hooks/useSignIn';
import { CodeSignIn } from './CodeSignIn';
import { PasswordSignIn } from './PasswordSignIn';

type SignInMethod = 'password' | 'code';

/** Why the last session ended, left by whichever call met the 401. Shown once: taking it removes it. */
function useSignInNotice(): string | null {
  const [notice, setNotice] = useState<string | null>(null);

  // React runs an effect twice in development, and the second run, which finds nothing, must
  // not wipe what the first one took.
  useEffect(() => {
    const reason = takeSignInNotice();
    // The reason is in sessionStorage, which only the browser has: it can be read after hydration only.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (reason) setNotice(reason);
  }, []);

  return notice;
}

/** The sign-in page's form: with a password, or with a one-time code sent by email. */
export function SignInForm() {
  const router = useRouter();
  const callbackUrl = useSearchParams().get(CALLBACK_PARAM);
  const { user } = useSession();
  const [method, setMethod] = useState<SignInMethod>('password');
  const passwordSignIn = useSignIn(callbackUrl);
  const codeSignIn = useCodeSignIn(callbackUrl);
  const notice = useSignInNotice();

  // Someone who came here signed in has nothing to do here. A sign-in made on this page goes
  // where that sign-in sends it, which for a code is not always where this would.
  const hasSignedInHere = !passwordSignIn.isIdle || !codeSignIn.signIn.isIdle;
  useEffect(() => {
    if (user && !hasSignedInHere) router.replace(afterSignInPath(user, callbackUrl));
  }, [user, hasSignedInHere, callbackUrl, router]);

  const hasFailure =
    passwordSignIn.isError || codeSignIn.signIn.isError || codeSignIn.sendCode.isError;

  return (
    <div className="space-y-4">
      {notice && !hasFailure && <AuthNotice tone="info">{notice}</AuthNotice>}

      {method === 'password' ? (
        <PasswordSignIn signIn={passwordSignIn} />
      ) : (
        <CodeSignIn codeSignIn={codeSignIn} />
      )}

      <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden>
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <Button
        type="button"
        variant="outline"
        className="h-11 w-full"
        onClick={() => setMethod(method === 'password' ? 'code' : 'password')}
      >
        {method === 'password' ? 'Sign in with a one-time code' : 'Sign in with a password'}
      </Button>
    </div>
  );
}
