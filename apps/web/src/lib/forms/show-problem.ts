/** Tells the person why the backend refused what a form sent. */
import { isApiProblem } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import { isRoutedProblem } from '@/lib/problem-routing';

import { showOnFields } from './show-on-fields';

const UNEXPECTED = 'Something went wrong. Try again.';

/**
 * The backend's violations go to their fields; anything else is said in a message, in the
 * backend's own sentence. A problem the app routes (the session ended, no access) is left to it,
 * so that it is not told twice.
 */
export function showProblemOnForm<Values extends FieldValues>(
  form: UseFormReturn<Values>,
  error: unknown,
): void {
  if (isRoutedProblem(error)) return;
  if (!isApiProblem(error)) return void toast.error(UNEXPECTED);

  const withoutField = showOnFields(form, error.violations);
  const everyViolationIsShown = error.violations.length > 0 && withoutField.length === 0;
  if (!everyViolationIsShown) toast.error(error.detail);
}

/** Says a problem that belongs to no field: a read that failed, an action of a row. */
export function tellProblem(error: unknown): void {
  if (isRoutedProblem(error)) return;
  toast.error(isApiProblem(error) ? error.detail : UNEXPECTED);
}
