'use client';

import { availabilityOf } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { api } from '@/lib/api';

import type { AvailabilityState, CheckedField } from './registration-form';

const TYPING_PAUSE_MS = 400;
const ANSWER_HOLDS_MS = 30_000;

/**
 * Whether what is typed into a field can still be registered, asked once the typing has stopped.
 * Only a value that passes the field's own rule is asked about: the backend refuses any other.
 * `isAsked` turns the question off: once the person is registered, their own values are taken.
 */
export function useAvailability(
  field: CheckedField,
  typed: string,
  rule: RegExp,
  isAsked = true,
): AvailabilityState {
  const value = typed.trim();
  const settledValue = useDebouncedValue(value, TYPING_PAUSE_MS);
  const isCheckable = rule.test(value);
  const hasSettled = settledValue === value;

  const check = useQuery({
    queryKey: ['account', 'availability', field, settledValue],
    queryFn: () => availabilityOf(api, { [field]: settledValue }),
    enabled: isAsked && isCheckable && hasSettled,
    staleTime: ANSWER_HOLDS_MS,
    retry: false,
  });

  if (!isAsked || !isCheckable) return 'idle';
  if (!hasSettled || check.isPending) return 'checking';
  // Nobody answered: the value is not called free, and the registration decides.
  return check.data ?? 'idle';
}
