'use client';

import {
  askForEmailChange,
  confirmEmailChange,
  isApiProblem,
  sendVerificationCode,
  withdrawEmailChange,
  type SessionInfo,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import { sentenceOfFailedCode } from '@/components/auth/code-problems';
import { useCodeRequest } from '@/components/auth/useCodeRequest';
import { useSession } from '@/hooks/useSession';
import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';
import { endSessionHere } from '@/lib/query-client';
import { signInUrl } from '@/lib/routes';

import { PROFILE_PATH } from './useOwnProfile';

/** No address waits on the account (any more): withdrawn or verified elsewhere. */
const NOT_PENDING = 'email-change-not-pending';
const CHANGED = 'Email changed. Sign in again.';

/**
 * A person's change of their own email. The new address is saved and waits (`pendingEmailId`);
 * a code is mailed to it; the code, entered while signed in, makes it the account's email and
 * ends the session.
 */
export function useEmailChange(user: SessionInfo) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { refresh } = useSession();
  const { sendCode, resendSecondsLeft } = useCodeRequest((email: string) =>
    sendVerificationCode(api, email),
  );

  const confirm = useMutation({
    mutationFn: (code: string) => confirmEmailChange(api, code),
    onSuccess: (sentence) => {
      endSessionHere(queryClient, sentence || CHANGED);
      router.replace(signInUrl(PROFILE_PATH));
    },
    onError: (error) => {
      if (!isApiProblem(error) || error.code !== NOT_PENDING) return;
      // The page shows a change that is no longer there: say so, and show the account as it is.
      toast.error(error.detail);
      void refresh();
    },
  });

  function sendCodeTo(newEmail: string) {
    confirm.reset();
    sendCode.mutate(newEmail);
  }

  const ask = useMutation({
    mutationFn: async (newEmail: string) => {
      await askForEmailChange(api, newEmail);
      await refresh();
    },
    // Saving the address mails nothing: the code is asked for here.
    onSuccess: (_saved, newEmail) => sendCodeTo(newEmail),
  });

  const withdraw = useMutation({
    mutationFn: async () => {
      await withdrawEmailChange(api, user.emailId);
      await refresh();
    },
    onSuccess: () => {
      confirm.reset();
      sendCode.reset();
      toast.success('Email change cancelled');
    },
    onError: tellProblem,
  });

  return {
    ask,
    withdraw,
    confirm,
    sendCodeAgain: () => {
      if (user.pendingEmailId) sendCodeTo(user.pendingEmailId);
    },
    isSendingCode: sendCode.isPending,
    resendSecondsLeft,
    /** What a refused code, or a refused request for one, said. */
    codeFailure: sentenceOfFailedCode(confirm.error ?? sendCode.error),
  };
}

export type EmailChange = ReturnType<typeof useEmailChange>;
