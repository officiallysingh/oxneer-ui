'use client';

import { sendVerificationCode, verifyEmailCode, type EmailCode } from '@oxneer/api';
import { useMutation } from '@tanstack/react-query';

import { api } from '@/lib/api';

import { useCodeRequest } from './useCodeRequest';

/**
 * Proving an email with a mailed code, without a session: for an account whose email is not
 * verified, and before a registration.
 */
export function useEmailProof() {
  const { sendCode, resendSecondsLeft } = useCodeRequest((email) =>
    sendVerificationCode(api, email),
  );
  const verify = useMutation({
    mutationFn: (emailCode: EmailCode) => verifyEmailCode(api, emailCode),
  });

  return { sendCode, verify, resendSecondsLeft };
}
