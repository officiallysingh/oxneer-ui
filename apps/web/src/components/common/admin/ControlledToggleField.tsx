'use client';

import type { ComponentProps } from 'react';
import {
  useController,
  type Control,
  type FieldPathByValue,
  type FieldValues,
} from 'react-hook-form';

import { ToggleField } from './ToggleField';

interface ControlledToggleFieldProps<Values extends FieldValues> extends Omit<
  ComponentProps<typeof ToggleField>,
  'value' | 'onChange' | 'changed'
> {
  control: Control<Values>;
  /** A yes-or-no field of the form. */
  name: FieldPathByValue<Values, boolean>;
  /** Whether a value that differs from the saved one is marked. Off in a form that creates. */
  marksChange?: boolean;
}

/** A `ToggleField` of a react-hook-form form, with its "changed" mark from the form's state. */
export function ControlledToggleField<Values extends FieldValues>({
  control,
  name,
  marksChange = true,
  ...toggleProps
}: ControlledToggleFieldProps<Values>) {
  const { field, fieldState } = useController({ control, name });

  return (
    <ToggleField
      {...toggleProps}
      value={field.value}
      onChange={field.onChange}
      changed={marksChange && fieldState.isDirty}
    />
  );
}
