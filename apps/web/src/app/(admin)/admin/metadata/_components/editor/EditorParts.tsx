'use client';

import type { ReactNode } from 'react';
import { AlertCircle, type LucideIcon } from 'lucide-react';
import {
  Button,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
} from '@oxneer/ui';

import Tip from '@/components/common/admin/Tip';

interface IconActionProps {
  icon: LucideIcon;
  /** What the tooltip says: "Move up". */
  tip: string;
  /** What a screen reader says: "Move Brand up". */
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: 'default' | 'danger';
}

/** An icon button of a row of the editor: 44 px on a phone, 36 px with a pointer. */
export function IconAction({
  icon: Icon,
  tip,
  label,
  onClick,
  disabled,
  tone = 'default',
}: IconActionProps) {
  return (
    <Tip label={tip}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        className={cn(
          'h-11 w-11 shrink-0 text-muted-foreground hover:bg-muted md:h-9 md:w-9',
          tone === 'danger' ? 'hover:text-destructive' : 'hover:text-foreground',
        )}
      >
        <Icon />
      </Button>
    </Tip>
  );
}

/** What is wrong at a place that is not one input: a group without a field, a rule without options. */
export function EditorError({ id, message }: { id?: string; message: string | undefined }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="flex items-center gap-1.5 text-[13px] text-destructive">
      <AlertCircle aria-hidden className="h-3.5 w-3.5 shrink-0" />
      {message}
    </p>
  );
}

interface SelectFieldProps<Value extends string> {
  id: string;
  label: string;
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
  disabled?: boolean;
  hint?: ReactNode;
}

/** A choice among a few, with its label above. */
export function SelectField<Value extends string>({
  id,
  label,
  value,
  options,
  onChange,
  disabled,
  hint,
}: SelectFieldProps<Value>) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value}
        onValueChange={(picked) => onChange(picked as Value)}
        disabled={disabled}
      >
        <SelectTrigger id={id} className="h-10 w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-80">
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hint && <p className="text-[13px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** A part of a field's settings with its own small heading: its rules, its attributes. */
export function EditorSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2.5">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h4>
      {children}
    </div>
  );
}

interface ReadProblemProps {
  /** What could not be read, as a sentence: "The types of value could not be read." */
  message: string;
  onRetry: () => void;
  /** The read is under way again. */
  isReading: boolean;
}

/**
 * Something the editor is built from could not be read. Without it a list of choices is empty,
 * which must not look like "there is nothing to choose": it is said, with a way to read again.
 */
export function ReadProblem({ message, onRetry, isReading }: ReadProblemProps) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      <span className="flex min-w-0 items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />
        {message}
      </span>
      <Button type="button" variant="outline" size="sm" onClick={onRetry} disabled={isReading}>
        Try again
      </Button>
    </div>
  );
}
