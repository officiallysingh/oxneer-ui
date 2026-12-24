'use client';

import { useMutation } from '@tanstack/react-query';

import { isAskedTooSoon } from './code-problems';
import { useResendWait } from './useResendWait';

/**
 * Asking for a one-time code, and the minute before another can be asked for. `send` is the call
 * of the screen: a sign-in code, a code that proves an email, a code for a forgotten password.
 */
export function useCodeRequest<Answer>(send: (recipient: string) => Promise<Answer>) {
  const resendWait = useResendWait();

  const sendCode = useMutation({
    mutationFn: send,
    onSuccess: resendWait.start,
    // The last code is less than a minute old: the next one has to wait as well.
    onError: (error) => {
      if (isAskedTooSoon(error)) resendWait.start();
    },
  });

  return { sendCode, resendSecondsLeft: resendWait.secondsLeft };
}
