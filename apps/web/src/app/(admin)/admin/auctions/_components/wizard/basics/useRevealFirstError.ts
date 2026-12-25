'use client';

import { useEffect } from 'react';

/** The Basics form's fields in the order of the screen, each with the id of its control. */
const FIELDS_IN_ORDER: [field: string, controlId: string][] = [
  ['title', 'title'],
  ['referenceId', 'referenceId'],
  ['description', 'description'],
  ['tags', 'tags'],
  ['currency', 'currency'],
  ['startEmail', 'startEmail'],
  ['auctioneers', 'auctioneers'],
  ['subCategories', 'subCategories'],
  ['unitName', 'unitName'],
  ['items', 'items'],
  ['openingPrice', 'openingPrice'],
  ['reserveAmount', 'reserveAmount'],
];

/**
 * Brings the first field with an error into view and puts the cursor in it, whenever the screen
 * is given new errors: a save that was refused says so where the person has to act, without a
 * message elsewhere to find.
 */
export function useRevealFirstError(errors: Record<string, string>): void {
  useEffect(() => {
    const first = FIELDS_IN_ORDER.find(([field]) => errors[field]);
    if (!first) return;
    const control = document.getElementById(first[1]);
    if (!control) return;
    control.scrollIntoView({ block: 'center' });
    control.focus({ preventScroll: true });
  }, [errors]);
}
