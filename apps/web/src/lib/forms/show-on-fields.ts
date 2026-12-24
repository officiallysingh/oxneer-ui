/** Puts the backend's field violations beside the fields of a form. */
import type { FieldViolation } from '@oxneer/api';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';

export interface ShowOnFieldsOptions<Values extends FieldValues> {
  /**
   * The form's field for a property of the request, where the two have different names: a form
   * that edits `unit.openingPrice` as `openingPrice` names `{ 'unit.openingPrice': 'openingPrice' }`.
   */
  fieldOf?: Readonly<Record<string, Path<Values>>>;
}

/** Between the messages of one field, when the backend sends more than one. */
const BETWEEN_MESSAGES = ' · ';

/**
 * Shows each violation at its field, and puts the cursor into the first of them. Answers the
 * violations that have no field in this form (the backend named none, or one the form does not
 * hold), for the caller to show another way.
 *
 * A field counts as the form's when it has a value: give every field a default value, an empty
 * text included.
 */
export function showOnFields<Values extends FieldValues>(
  form: UseFormReturn<Values>,
  violations: FieldViolation[],
  { fieldOf = {} }: ShowOnFieldsOptions<Values> = {},
): FieldViolation[] {
  const withoutField: FieldViolation[] = [];
  const messagesOfField = new Map<Path<Values>, string[]>();

  for (const violation of violations) {
    const field = formFieldOf(form, violation, fieldOf);
    if (field === null) {
      withoutField.push(violation);
      continue;
    }
    const messages = messagesOfField.get(field) ?? [];
    if (!messages.includes(violation.message)) messages.push(violation.message);
    messagesOfField.set(field, messages);
  }

  let isFirst = true;
  for (const [field, messages] of messagesOfField) {
    form.setError(
      field,
      { type: 'server', message: messages.join(BETWEEN_MESSAGES) },
      { shouldFocus: isFirst },
    );
    isFirst = false;
  }
  return withoutField;
}

function formFieldOf<Values extends FieldValues>(
  form: UseFormReturn<Values>,
  violation: FieldViolation,
  renamed: Readonly<Record<string, Path<Values>>>,
): Path<Values> | null {
  if (violation.field === null) return null;
  // The backend writes a place in a list as `units[2].name`. The form reads that as it is.
  const field = (renamed[violation.field] ?? violation.field) as Path<Values>;
  return form.getValues(field) !== undefined ? field : null;
}
