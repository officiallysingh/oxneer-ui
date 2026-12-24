'use client';

import { useCallback, useEffect, useState } from 'react';
import { isApiProblem } from '@oxneer/api';
import { useSession } from '@/hooks/useSession';

/** Reads the signed-in user's details fresh from the server, so the profile form never edits
 *  a copy that was read some time ago. */
export function useSelfInfo(enabled: boolean) {
  const { user: userInfo, refresh } = useSession();
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    refresh()
      .then(() => {
        if (cancelled) return;
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(isApiProblem(err) ? err.detail : 'Your profile couldn’t be loaded.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, attempt, refresh]);

  const retry = useCallback(() => {
    setLoading(true);
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  return { userInfo, loading, error, retry };
}
