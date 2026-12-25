import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';

/** What a refused save says at one field of a form. */
export interface ProblemAtField<Values extends FieldValues> {
  field: Path<Values>;
  message: string;
}

/**
 * Shows a refused save at the form's fields, each field's sentences in one line. Answers the
 * fields that got one.
 */
export function showProblemsAtFields<Values extends FieldValues>(
  form: UseFormReturn<Values>,
  problems: readonly ProblemAtField<Values>[],
): Path<Values>[] {
  const messagesOf = new Map<Path<Values>, string[]>();
  for (const { field, message } of problems) {
    messagesOf.set(field, [...(messagesOf.get(field) ?? []), message]);
  }
  for (const [field, messages] of messagesOf) {
    form.setError(field, { type: 'server', message: [...new Set(messages)].join(' · ') });
  }
  return [...messagesOf.keys()];
}

/** Brings the row with this id into view and puts the focus on it. */
export function revealRow(id: string): void {
  const row = document.getElementById(id);
  row?.scrollIntoView({ block: 'center' });
  row?.focus({ preventScroll: true });
}
