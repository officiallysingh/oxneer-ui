'use client';

import type { ComponentProps } from 'react';
import {
  useController,
  type Control,
  type FieldPathByValue,
  type FieldValues,
} from 'react-hook-form';

import { FormField } from './FormField';

type FormFieldProps = ComponentProps<typeof FormField>;

interface ControlledFormFieldProps<Values extends FieldValues> extends Omit<
  FormFieldProps,
  'value' | 'onChange' | 'onBlur' | 'error' | 'changed' | 'inputRef'
> {
  control: Control<Values>;
  /** A text field of the form. */
  name: FieldPathByValue<Values, string>;
  /**
   * Whether a value that differs from the saved one is marked. Off in a form that creates: there
   * everything typed is new.
   */
  marksChange?: boolean;
}

/**
 * A `FormField` of a react-hook-form form: the value, the error (the form's own or the
 * backend's, set by `showOnFields`) and the "changed" mark come from the form's state.
 */
export function ControlledFormField<Values extends FieldValues>({
  control,
  name,
  marksChange = true,
  ...fieldProps
}: ControlledFormFieldProps<Values>) {
  const { field, fieldState } = useController({ control, name });

  return (
    <FormField
      {...fieldProps}
      value={field.value}
      onChange={fieldProps.readOnly ? undefined : field.onChange}
      onBlur={field.onBlur}
      inputRef={field.ref}
      error={fieldState.error?.message}
      changed={marksChange && fieldState.isDirty}
    />
  );
}
