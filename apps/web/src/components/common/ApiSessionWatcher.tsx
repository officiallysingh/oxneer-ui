'use client';

import { useEffect } from 'react';
import { toast } from '@oxneer/ui';
import { SESSION_ERROR_EVENT } from '@oxneer/api/legacy';

/**
 * Surfaces API errors raised when the session expires (401, or a 403 whose
 * session check also fails — a plain permission 403 doesn't log out) as a toast,
 * before the client is redirected to /sign-in. The message is also stored in
 * sessionStorage so the login page can render it.
 */
export function ApiSessionWatcher() {
  useEffect(() => {
    const onSessionError = (event: Event) => {
      const message = (event as CustomEvent<string>).detail;
      if (message) toast.error(message);
    };

    window.addEventListener(SESSION_ERROR_EVENT, onSessionError);
    return () => window.removeEventListener(SESSION_ERROR_EVENT, onSessionError);
  }, []);

  return null;
}
