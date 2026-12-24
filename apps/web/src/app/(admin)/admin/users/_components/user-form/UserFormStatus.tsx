'use client';

import { useFormState, useWatch, type Control } from 'react-hook-form';

import { ChangedDot } from '@/components/common/admin/ChangedDot';
import { changedFields } from '@/hooks/useVersionedEdit';

import { plural } from '../../_lib/user-display';
import { FIELD_LABELS, orderedErrors, type UserFormValues } from '../../_lib/user-form';

interface UserFormStatusProps {
  control: Control<UserFormValues>;
  /** Said while nothing is wrong and nothing is changed. */
  whenUnchanged: string;
  /** Whether what was changed is named: on an edit, where every change is a change of a record. */
  namesChanges?: boolean;
}

/** The left side of the form's action bar: what needs attention, or what is not saved yet. */
export function UserFormStatus({ control, whenUnchanged, namesChanges }: UserFormStatusProps) {
  const { errors, isSubmitted, defaultValues } = useFormState({ control });
  const values = useWatch({ control });

  const errorCount = isSubmitted ? orderedErrors(errors).length : 0;
  if (errorCount > 0) {
    return (
      <span className="font-medium text-destructive">
        {plural(errorCount, 'field')} {errorCount === 1 ? 'needs' : 'need'} attention
      </span>
    );
  }

  // A form's default values are all there once it is filled; the types only do not say so.
  const saved = defaultValues as UserFormValues;
  const typed = { ...saved, ...values } as UserFormValues;
  const changed = namesChanges ? changedFields(typed, saved) : [];
  if (changed.length === 0) return <>{whenUnchanged}</>;

  return (
    <span className="flex items-center gap-2 font-medium text-foreground">
      <ChangedDot className="" />
      {plural(changed.length, 'unsaved change')} ·{' '}
      {changed.map((field) => FIELD_LABELS[field]).join(', ')}
    </span>
  );
}
