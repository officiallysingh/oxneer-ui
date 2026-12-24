'use client';

import { Button, InputOTP, InputOTPGroup, InputOTPSlot, Label } from '@oxneer/ui';
import { Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { TextAction } from '@/components/common/admin/TextAction';

import { AuthNotice } from './AuthNotice';

/** Every one-time code of the platform has six digits. */
export const CODE_LENGTH = 6;
const ONLY_DIGITS = '^\\d+$';
const SLOTS = Array.from({ length: CODE_LENGTH }, (_, index) => index);

interface CodeEntryProps {
  /** Unique on the page: the label points at the input by it. */
  id: string;
  /** What a refused code or a refused request for a new one said. */
  error: string | null;
  /** What the code does: "Sign in", "Verify email". */
  submitLabel: string;
  busyLabel: string;
  isBusy: boolean;
  /** Tries the code. Rejects when it is refused: the entry is then cleared for the next one. */
  onSubmit: (code: string) => Promise<unknown>;
  onResend: () => void;
  isResending: boolean;
  /** The platform sends one code a minute: the seconds until another can be asked for. */
  resendSecondsLeft: number;
  /** What else the step asks for, between the code and the button: the new password. */
  children?: React.ReactNode;
  /**
   * Whether the cursor starts in the code. Off where the entry is one part of a longer page that
   * a person may open for something else.
   */
  autoFocus?: boolean;
}

/**
 * Where a person types the six digits of a mailed code, and asks for another. Every screen that
 * takes a code uses it: sign-in, the email verification, sign-up, a forgotten password.
 */
export function CodeEntry({
  id,
  error,
  submitLabel,
  busyLabel,
  isBusy,
  onSubmit,
  onResend,
  isResending,
  resendSecondsLeft,
  children,
  autoFocus = true,
}: CodeEntryProps) {
  const [code, setCode] = useState('');
  const entry = useRef<HTMLInputElement>(null);
  const [refusals, setRefusals] = useState(0);

  // After a refused code the cursor goes back into the field, once the field is on again: the
  // button took the cursor, and the field was off during the attempt.
  useEffect(() => {
    if (refusals > 0 && !isBusy) entry.current?.focus();
  }, [refusals, isBusy]);

  const isComplete = code.length === CODE_LENGTH;
  const mustWait = resendSecondsLeft > 0;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!isComplete || isBusy) return;
    try {
      await onSubmit(code);
    } catch {
      // The parent says why. The refused digits go: the field is full, and typing into a full
      // field changes only its last digit.
      setCode('');
      setRefusals((count) => count + 1);
    }
  }

  function resend() {
    // The digits typed so far belong to the code that the new one replaces.
    setCode('');
    onResend();
  }

  return (
    <form data-slot="code-entry" onSubmit={submit} noValidate className="space-y-4">
      {error && <AuthNotice tone="error">{error}</AuthNotice>}

      <div className="space-y-1.5">
        <Label htmlFor={id}>Code from the email</Label>
        <InputOTP
          id={id}
          ref={entry}
          maxLength={CODE_LENGTH}
          pattern={ONLY_DIGITS}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus={autoFocus}
          value={code}
          onChange={setCode}
          disabled={isBusy}
          aria-invalid={error ? true : undefined}
          containerClassName="justify-center"
        >
          <InputOTPGroup>
            {SLOTS.map((slot) => (
              <InputOTPSlot key={slot} index={slot} className="h-11 w-11 text-base" />
            ))}
          </InputOTPGroup>
        </InputOTP>
      </div>

      {children}

      <Button
        type="submit"
        className="h-11 w-full text-base font-medium"
        disabled={!isComplete || isBusy}
      >
        {isBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
        {isBusy ? busyLabel : submitLabel}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Didn’t get it?{' '}
        <TextAction onClick={resend} disabled={mustWait || isResending || isBusy}>
          {mustWait ? `Send again in ${resendSecondsLeft} s` : 'Send again'}
        </TextAction>
      </p>
    </form>
  );
}
