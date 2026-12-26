'use client';

import type { ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';
import { cn, Label, Textarea } from '@oxneer/ui';

import { ChangedDot } from './ChangedDot';

interface TextareaFieldProps {
  id: string;
  label: string;
  value: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  error?: string;
  optional?: boolean;
  required?: boolean;
  disabled?: boolean;
  /** Shows the whole text, wrapped, with nothing to type: what a viewer gets who may not change it. */
  readOnly?: boolean;
  /** Help text under the field. */
  hint?: ReactNode;
  /** Marks the field as an unsaved change. */
  changed?: boolean;
  maxLength?: number;
  /** The lines the field shows before anything is typed. It grows by the handle, not by itself. */
  rows?: number;
  /** The textarea itself, for a form library that puts the cursor into the first wrong field. */
  textareaRef?: React.Ref<HTMLTextAreaElement>;
}

/**
 * `FormField` for a text of several lines, such as a description: the same label, marks, error
 * and hint. The wrapper gets `${id}-field` so error summaries can link to it.
 */
export function TextareaField({
  id,
  label,
  value,
  onChange,
  onBlur,
  placeholder,
  error,
  optional,
  required,
  disabled,
  readOnly,
  hint,
  changed,
  maxLength,
  rows = 2,
  textareaRef,
}: TextareaFieldProps) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div id={`${id}-field`} className="scroll-mt-24 space-y-1.5">
      <Label
        htmlFor={id}
        className={cn(error && 'text-destructive', disabled && 'text-muted-foreground')}
      >
        {label}
        {required && (
          <span className="ml-0.5 text-destructive" aria-hidden="true">
            *
          </span>
        )}
        {optional && <span className="ml-1 font-normal text-muted-foreground">(optional)</span>}
        {changed && <ChangedDot />}
      </Label>
      <Textarea
        id={id}
        ref={textareaRef}
        rows={rows}
        value={value}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        onBlur={onBlur}
        placeholder={placeholder}
        maxLength={maxLength}
        disabled={disabled}
        readOnly={readOnly}
        aria-invalid={!!error || undefined}
        aria-required={required || undefined}
        aria-describedby={describedBy}
        className={cn(
          'min-h-0',
          readOnly ? 'resize-none bg-muted/60 text-muted-foreground' : 'resize-y',
          error && 'border-destructive focus-visible:ring-destructive',
          !error && changed && 'border-primary',
        )}
      />
      {error && (
        <p id={errorId} className="flex items-center gap-1.5 text-xs font-medium text-destructive">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="text-[12.5px] text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
