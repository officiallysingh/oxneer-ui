'use client';

import { useCallback, useState } from 'react';

import { useNow } from '@/hooks/useNow';

/** The platform sends one code a minute. */
export const RESEND_WAIT_SECONDS = 60;

const SECOND = 1000;

/** The wait before another code can be asked for, counted down by the second. */
export function useResendWait(): { secondsLeft: number; start: () => void } {
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const now = useNow(SECOND);

  const start = useCallback(() => setEndsAt(Date.now() + RESEND_WAIT_SECONDS * SECOND), []);

  const msLeft = endsAt === null ? 0 : endsAt - now.getTime();
  // Just after `start` the clock of `useNow` is up to a second behind: never more than the whole wait.
  const secondsLeft = Math.min(RESEND_WAIT_SECONDS, Math.max(0, Math.ceil(msLeft / SECOND)));
  return { secondsLeft, start };
}
