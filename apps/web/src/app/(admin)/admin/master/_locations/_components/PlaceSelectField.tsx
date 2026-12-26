'use client';

import { AlertCircle } from 'lucide-react';
import { Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@oxneer/ui';
import {
  useController,
  type Control,
  type FieldPathByValue,
  type FieldValues,
} from 'react-hook-form';

import { ChangedDot } from '@/components/common/admin/ChangedDot';

interface PlaceSelectFieldProps<Values extends FieldValues> {
  control: Control<Values>;
  /** The field that holds the id of the place picked. */
  name: FieldPathByValue<Values, string>;
  id: string;
  label: string;
  /** The places to pick from. */
  options: readonly { id: string; name: string }[];
  placeholder: string;
  hint?: string;
  disabled?: boolean;
  /** Whether a pick that differs from the saved one is marked. Off in a form that creates. */
  marksChange?: boolean;
  /** Told after a pick, for what depends on it: another state empties the city. */
  onPicked?: () => void;
}

/** Picks the state a city lies in, or the city an area lies in. */
export function PlaceSelectField<Values extends FieldValues>({
  control,
  name,
  id,
  label,
  options,
  placeholder,
  hint,
  disabled,
  marksChange = false,
  onPicked,
}: PlaceSelectFieldProps<Values>) {
  const { field, fieldState } = useController({ control, name });
  const problem = fieldState.error?.message;
  const describedBy =
    [problem && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined;

  return (
    <div id={`${id}-field`} className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        <span className="ml-0.5 text-destructive" aria-hidden>
          *
        </span>
        {marksChange && fieldState.isDirty && <ChangedDot />}
      </Label>
      <Select
        value={field.value}
        onValueChange={(picked) => {
          field.onChange(picked);
          onPicked?.();
        }}
        disabled={disabled}
      >
        <SelectTrigger
          id={id}
          onBlur={field.onBlur}
          aria-invalid={problem ? true : undefined}
          aria-describedby={describedBy}
          aria-required
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {problem && (
        <p
          id={`${id}-error`}
          className="flex items-center gap-1.5 text-xs font-medium text-destructive"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {problem}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className="text-[12.5px] text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
