'use client';

import { recoverPassword, sendPasswordRecoveryCode, type PasswordRecovery } from '@oxneer/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import { useCodeRequest } from '@/components/auth/useCodeRequest';
import { api } from '@/lib/api';
import { endSessionHere } from '@/lib/query-client';
import { ROUTES } from '@/lib/routes';

const CHANGED = 'Password changed successfully. Sign in with your new password';

/**
 * A forgotten password, set again without a session: asking for the code, and setting the new
 * password with it. That signs nobody in and ends every session of the person, so the sign-in
 * page comes next, with the platform's sentence.
 */
export function usePasswordRecovery() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { sendCode, resendSecondsLeft } = useCodeRequest((loginName) =>
    sendPasswordRecoveryCode(api, loginName),
  );

  const recover = useMutation({
    mutationFn: (recovery: PasswordRecovery) => recoverPassword(api, recovery),
    onSuccess: (sentence) => {
      endSessionHere(queryClient, sentence || CHANGED);
      router.replace(ROUTES.signIn);
    },
  });

  return { sendCode, recover, resendSecondsLeft };
}
