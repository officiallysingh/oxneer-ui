'use client';

import type { ComponentProps } from 'react';
import {
  useController,
  type Control,
  type FieldPathByValue,
  type FieldValues,
} from 'react-hook-form';

import { TextareaField } from './TextareaField';

type TextareaFieldProps = ComponentProps<typeof TextareaField>;

interface ControlledTextareaFieldProps<Values extends FieldValues> extends Omit<
  TextareaFieldProps,
  'value' | 'onChange' | 'onBlur' | 'error' | 'changed' | 'textareaRef'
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
 * A `TextareaField` of a react-hook-form form, as `ControlledFormField` is for one line: the
 * value, the error and the "changed" mark come from the form's state.
 */
export function ControlledTextareaField<Values extends FieldValues>({
  control,
  name,
  marksChange = true,
  ...fieldProps
}: ControlledTextareaFieldProps<Values>) {
  const { field, fieldState } = useController({ control, name });

  return (
    <TextareaField
      {...fieldProps}
      value={field.value}
      onChange={fieldProps.readOnly ? undefined : field.onChange}
      onBlur={field.onBlur}
      // A callback, so that the form's ref is called and not read while rendering.
      textareaRef={(element) => field.ref(element)}
      error={fieldState.error?.message}
      changed={marksChange && fieldState.isDirty}
    />
  );
}
