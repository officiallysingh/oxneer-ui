'use client';

import { useEffect, useRef } from 'react';
import type { Auction } from '@oxneer/api';
import type { FieldValues, Path, PathValue, UseFormReturn } from 'react-hook-form';

import { typedKeysOf } from '../_lib/wizard/typed';

/**
 * Fills a form again from what was read while the person has typed in it: what they changed
 * stays, and stays marked as changed; everything else, and what counts as saved, is the read.
 */
export function refillKeepingTyped<Values extends FieldValues>(
  form: UseFormReturn<Values>,
  read: Values,
): void {
  const typed = form.getValues();
  // What the form was last filled with or saved as.
  const saved = form.formState.defaultValues as Values | undefined;
  const typedKeys = saved ? typedKeysOf(typed, saved) : [];

  form.reset(read);
  for (const key of typedKeys) {
    const name = key as Path<Values>;
    form.setValue(name, typed[key] as PathValue<Values, Path<Values>>, { shouldDirty: true });
  }
}

/**
 * Runs `refill` when the auction the forms are filled from was read again under a form that
 * stays open: after "Reload and keep my changes". A discarding reload starts the forms anew,
 * and does not come by here.
 */
export function useRefillOnReload(filledFrom: Auction, refill: (read: Auction) => void): void {
  const filledWith = useRef(filledFrom);
  const latestRefill = useRef(refill);
  useEffect(() => {
    latestRefill.current = refill;
  });
  useEffect(() => {
    if (filledWith.current === filledFrom) return;
    filledWith.current = filledFrom;
    latestRefill.current(filledFrom);
  }, [filledFrom]);
}
