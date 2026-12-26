'use client';

import type { ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';
import { Label } from '@oxneer/ui';
import {
  useController,
  type Control,
  type FieldPathByValue,
  type FieldValues,
} from 'react-hook-form';

import { ChangedDot } from './ChangedDot';
import { TagInput } from './TagInput';

interface ControlledTagsFieldProps<Values extends FieldValues> {
  control: Control<Values>;
  /** The tags of the form. */
  name: FieldPathByValue<Values, string[]>;
  /** The id of the field, which the summary of a refused form links to. */
  id: string;
  /** How many tags the record takes. */
  max: number;
  /** The rule in words, shown while nothing is wrong. */
  hint: ReactNode;
  disabled?: boolean;
  /** Whether tags that differ from the saved ones are marked. Off in a form that creates. */
  marksChange?: boolean;
}

/** The tags of a react-hook-form form: the words a record is found by, with what is wrong with them. */
export function ControlledTagsField<Values extends FieldValues>({
  control,
  name,
  id,
  max,
  hint,
  disabled,
  marksChange = false,
}: ControlledTagsFieldProps<Values>) {
  const { field, fieldState } = useController({ control, name });
  const problem = fieldState.error?.message;

  return (
    <div id={id} data-slot="tags-field" className="scroll-mt-24 space-y-1.5">
      <Label className={problem ? 'text-destructive' : undefined}>
        Tags <span className="font-normal text-muted-foreground">(optional)</span>
        {marksChange && fieldState.isDirty && <ChangedDot />}
      </Label>
      <fieldset disabled={disabled} className="min-w-0">
        <legend className="sr-only">Tags</legend>
        <TagInput value={field.value} onChange={field.onChange} max={max} />
      </fieldset>
      {problem ? (
        <p role="alert" className="flex items-start gap-1.5 text-[13px] text-destructive">
          <AlertCircle aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {problem}
        </p>
      ) : (
        <p className="text-[13px] text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}
