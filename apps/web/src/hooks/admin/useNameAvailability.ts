'use client';

import { useEffect, useState } from 'react';
import { resolvesExists } from '@/lib/exists-check';

/** `idle`: nothing is known, because nothing checkable is typed or the check could not be made. */
export type NameAvailability = 'idle' | 'checking' | 'available' | 'taken';

const DEBOUNCE_MS = 400;

interface NameAvailabilityOptions {
  /** Asks the backend whether the name is taken: `true`, or an `{ exists }` / `{ data }` answer. */
  check: (name: string) => Promise<unknown>;
  /** Only names matching this are checked (others stay `idle`). */
  pattern?: RegExp;
  enabled?: boolean;
}

/** Debounced "is this name free?" check for usernames, role names, permission names… */
export function useNameAvailability(
  name: string,
  { check, pattern, enabled = true }: NameAvailabilityOptions,
): NameAvailability {
  const [result, setResult] = useState<{ value: string; exists: boolean | null } | null>(null);
  const value = name.trim();
  const checkable = enabled && !!value && (!pattern || pattern.test(value));

  useEffect(() => {
    if (!checkable) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const exists = await isTaken(check, value);
      if (!cancelled) setResult({ value, exists });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // `check` is expected to be a stable API function.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, checkable]);

  if (!checkable) return 'idle';
  if (result?.value !== value) return 'checking';
  if (result.exists === null) return 'idle';
  return result.exists ? 'taken' : 'available';
}

/** Null when the check could not be made: a name is not called free because nobody answered. */
async function isTaken(
  check: NameAvailabilityOptions['check'],
  name: string,
): Promise<boolean | null> {
  try {
    const answer = await check(name);
    return await resolvesExists(Promise.resolve(answer));
  } catch {
    return null;
  }
}
