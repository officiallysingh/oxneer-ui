'use client';

import { useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@oxneer/ui';

import type { ValueDefinition } from '@/lib/attributes/definition';

/** What the control of one value gets, whatever its kind. */
export interface AttrControlProps {
  definition: ValueDefinition;
  /** The words that name the control: the property's label, or "Brands 2" for a list's entry. */
  label: string;
  /** The property's attributes the form reads (`resolveAttrs`). */
  attrs: Readonly<Record<string, string>>;
  value: unknown;
  /** `undefined` says that nothing is entered any more. */
  onChange: (value: unknown) => void;
  id: string;
  /** The id of the visible label. Without one the control is named by `label`. */
  labelId?: string;
  describedBy?: string;
  required: boolean;
  /** The backend refused the value: the sentence is shown under the control. */
  invalid: boolean;
  /** The designer made it read-only (`form:readonly`). */
  readOnly: boolean;
  disabled: boolean;
}

/** The attributes that name a control and tie it to its help and its error. */
export function namingOf(props: AttrControlProps) {
  return {
    'aria-labelledby': props.labelId,
    'aria-label': props.labelId ? undefined : props.label,
    'aria-describedby': props.describedBy,
    'aria-invalid': props.invalid || undefined,
  };
}

export function isLocked(props: Pick<AttrControlProps, 'readOnly' | 'disabled'>): boolean {
  return props.readOnly || props.disabled;
}

export const SIZE_CLASSES: Record<string, string> = {
  sm: 'h-8 px-2.5 py-1 text-xs md:text-xs',
  md: '',
  lg: 'h-11 px-4 text-base md:text-base',
  xl: 'h-12 px-4 text-lg md:text-lg',
};

export const TEXTAREA_SIZE_CLASSES: Record<string, string> = {
  sm: 'px-2.5 py-1.5 text-xs md:text-xs',
  md: '',
  lg: 'px-4 py-2.5 text-base md:text-base',
  xl: 'px-4 py-3 text-lg md:text-lg',
};

export const VARIANT_CLASSES: Record<string, string> = {
  default: '',
  outline: 'border-border bg-transparent',
  ghost: 'border-transparent bg-transparent hover:bg-muted/40',
  filled: 'border-transparent bg-muted',
  underline:
    'rounded-none border-0 border-b border-input bg-transparent px-0 focus-visible:border-primary focus-visible:ring-0 focus-visible:ring-offset-0',
};

export const WIDTH_CLASSES: Record<string, string> = {
  full: 'w-full',
  half: 'w-full md:w-1/2',
  auto: 'w-fit max-w-full',
  fixed: 'w-full sm:w-48',
};

export const COLUMN_CLASSES: Record<string, string> = {
  '1': '',
  '2': 'md:grid-cols-2',
  '3': 'md:grid-cols-3',
  '4': 'md:grid-cols-2 lg:grid-cols-4',
};

/** The classes of an input's box, as `form:size` and `form:variant` ask. */
export function boxClassOf(attrs: Readonly<Record<string, string>>): string {
  return cn(
    SIZE_CLASSES[attrs['form:size'] ?? 'md'],
    VARIANT_CLASSES[attrs['form:variant'] ?? 'default'],
  );
}

/** An attribute's text as a number, or undefined when it is none. */
export function numberOf(raw: string | number | undefined): number | undefined {
  if (raw === undefined || String(raw).trim() === '') return undefined;
  const number = Number(raw);
  return Number.isFinite(number) ? number : undefined;
}

export function RequiredMark() {
  return (
    <span className="ml-0.5 text-destructive" aria-hidden>
      *
    </span>
  );
}

/** The backend's sentence about a refused value, under its field. */
export function FieldError({ id, message }: { id: string; message: string | undefined }) {
  if (!message) return null;
  return (
    <p id={id} data-slot="attr-field-error" className="text-xs text-destructive">
      {message}
    </p>
  );
}

export function adornClassOf(attrs: Readonly<Record<string, string>>): string {
  return cn(
    (attrs['form:prefix'] || attrs['form:suffix']) && 'min-w-0 flex-1',
    attrs['form:prefix'] && 'rounded-l-none',
    attrs['form:suffix'] && 'rounded-r-none',
  );
}

/** An input with a fixed text before or after it ("₹", "kg"). */
export function Adorned({
  prefix,
  suffix,
  children,
}: {
  prefix?: string;
  suffix?: string;
  children: ReactNode;
}) {
  if (!prefix && !suffix) return <>{children}</>;
  const addon =
    'inline-flex shrink-0 items-center border border-input bg-muted px-3 text-sm text-muted-foreground';
  return (
    <div className="flex w-full items-stretch">
      {prefix && <span className={cn(addon, 'rounded-l-md border-r-0')}>{prefix}</span>}
      {children}
      {suffix && <span className={cn(addon, 'rounded-r-md border-l-0')}>{suffix}</span>}
    </div>
  );
}

interface SectionShellProps {
  title: string;
  required: boolean;
  helper?: string;
  /** `true`: can be folded; `collapsed`: starts folded. */
  collapsible?: string;
  /** The backend's sentence about the section itself (a list that is too short). */
  error?: string;
  /** Something inside was refused: a folded section opens, so that it is seen. */
  hasErrorInside: boolean;
  actions?: ReactNode;
  children: ReactNode;
}

/** The frame of a group or a list: its title, what can be done with it, and its fields. */
export function SectionShell({
  title,
  required,
  helper,
  collapsible,
  error,
  hasErrorInside,
  actions,
  children,
}: SectionShellProps) {
  const canCollapse = collapsible === 'true' || collapsible === 'collapsed';
  const [isOpenByChoice, setIsOpenByChoice] = useState(collapsible !== 'collapsed');
  const isOpen = isOpenByChoice || hasErrorInside;
  const contentId = useId();
  const errorId = useId();

  const heading = (
    <span className="text-sm font-semibold text-foreground">
      {title}
      {required && <RequiredMark />}
    </span>
  );

  return (
    <section
      data-slot="attr-field-section"
      aria-describedby={error ? errorId : undefined}
      className={cn(
        'overflow-hidden rounded-lg border border-border',
        error && 'border-destructive',
      )}
    >
      <div
        className={cn(
          'flex flex-wrap items-center gap-2 bg-muted/40 px-4 py-2.5',
          isOpen && 'border-b border-border',
        )}
      >
        {canCollapse ? (
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls={contentId}
            onClick={() => setIsOpenByChoice(!isOpen)}
            className="flex flex-1 items-center gap-2 rounded-sm text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronDown
              aria-hidden
              className={cn(
                'h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200',
                !isOpen && '-rotate-90',
              )}
            />
            {heading}
          </button>
        ) : (
          <div className="flex flex-1 items-center gap-2">{heading}</div>
        )}
        {actions}
      </div>
      {isOpen && (
        <div id={contentId} className="bg-background/60">
          {helper && <p className="px-4 pt-3 text-xs text-muted-foreground">{helper}</p>}
          {error && (
            <div className="px-4 pt-3">
              <FieldError id={errorId} message={error} />
            </div>
          )}
          {children}
        </div>
      )}
    </section>
  );
}
