'use client';

import { useId } from 'react';
import { Label, cn } from '@oxneer/ui';

import { isRequired, kindOf, type PropertyKind } from '@/lib/attributes/definition';
import { textOf } from '@/lib/attributes/form-values';
import { resolveAttrs } from '@/lib/attributes/protocol';
import type { PropertyDefinition } from '@oxneer/api';

import { AttrControl } from './AttrControl';
import { useAttrForm } from './AttrFormContext';
import { FieldError, RequiredMark, WIDTH_CLASSES, numberOf } from './AttrFieldParts';

interface AttrFieldValueProps {
  definition: PropertyDefinition;
  path: string;
  value: unknown;
}

/** The kinds whose control is several inputs or buttons: their label names the group, it is no `for`. */
const KINDS_OF_SEVERAL_INPUTS: readonly PropertyKind[] = ['ADDRESS', 'COORDINATES', 'FILE'];

/** One value of a record: its label, its control, the designer's help and the backend's refusal. */
export function AttrFieldValue({ definition, path, value }: AttrFieldValueProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const helperId = `${id}-help`;
  const errorId = `${id}-error`;
  const { errors, disabled, setValueAt } = useAttrForm();
  const attrs = resolveAttrs(definition.attributes ?? undefined, 'form', 'VALUE');
  const required = isRequired(definition);
  const error = errors[path];
  const helper = attrs['form:helper-text'];
  const labelPosition = attrs['form:label.position'] ?? 'top';
  const layout = labelPosition === 'left' ? 'horizontal' : (attrs['form:layout'] ?? 'vertical');
  const longest = numberOf(attrs['html:maxlength']);
  const typedLength = textOf(value).length;
  const describedBy = [helper && helperId, error && errorId].filter(Boolean).join(' ') || undefined;
  const isOneInput = !KINDS_OF_SEVERAL_INPUTS.includes(kindOf(definition));

  const label = (
    <div className={cn('flex items-center gap-2', labelPosition === 'hidden' && 'sr-only')}>
      <Label id={labelId} htmlFor={isOneInput ? id : undefined} className="text-sm font-medium">
        {definition.label}
        {required && <RequiredMark />}
      </Label>
    </div>
  );

  const control = (
    <div
      data-slot="attr-field"
      data-path={path}
      className={cn('space-y-1', WIDTH_CLASSES[attrs['form:width'] ?? 'full'])}
    >
      <AttrControl
        definition={definition}
        label={definition.label}
        attrs={attrs}
        value={value}
        // `undefined` says that nothing is entered any more.
        onChange={(next) => setValueAt(path, next)}
        id={id}
        labelId={labelId}
        describedBy={describedBy}
        required={required}
        invalid={Boolean(error)}
        readOnly={attrs['form:readonly'] === 'true'}
        disabled={disabled}
      />
      <FieldError id={errorId} message={error} />
      {(helper || attrs['form:show-count'] === 'true') && (
        <div className="flex items-start justify-between gap-3">
          {helper ? (
            <p id={helperId} className="text-xs text-muted-foreground">
              {helper}
            </p>
          ) : (
            <span />
          )}
          {attrs['form:show-count'] === 'true' && (
            <span
              aria-live="polite"
              className={cn(
                'shrink-0 text-xs tabular-nums text-muted-foreground',
                longest !== undefined && typedLength > longest && 'text-destructive',
              )}
            >
              {typedLength}
              {longest !== undefined && ` / ${longest}`}
            </span>
          )}
        </div>
      )}
    </div>
  );

  if (layout === 'horizontal') {
    return (
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-3">
        <div className="sm:w-40 sm:shrink-0 sm:pt-2">{label}</div>
        <div className="min-w-0 flex-1">{control}</div>
      </div>
    );
  }
  if (layout === 'inline') {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <div className="shrink-0">{label}</div>
        <div className="min-w-0 flex-1">{control}</div>
      </div>
    );
  }
  return (
    <div className="space-y-1.5">
      {label}
      {control}
    </div>
  );
}
