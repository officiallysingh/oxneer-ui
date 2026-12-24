/** Puts the backend's field violations beside the fields of a form. */
import type { FieldViolation } from '@oxneer/api';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';

/**
 * Shows each violation at its field. Answers the ones that have no field in this form (the
 * backend named none, or one the form does not hold), for the caller to show another way.
 */
export function showOnFields<Values extends FieldValues>(
  form: UseFormReturn<Values>,
  violations: FieldViolation[],
): FieldViolation[] {
  const withoutField: FieldViolation[] = [];
  let isFirst = true;

  for (const violation of violations) {
    if (violation.field === null || !holdsField(form, violation.field)) {
      withoutField.push(violation);
      continue;
    }
    form.setError(
      violation.field as Path<Values>,
      { type: 'server', message: violation.message },
      { shouldFocus: isFirst },
    );
    isFirst = false;
  }
  return withoutField;
}

function holdsField<Values extends FieldValues>(form: UseFormReturn<Values>, field: string) {
  return form.getValues(field as Path<Values>) !== undefined;
}
