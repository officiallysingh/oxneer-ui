'use client';

import { useMemo } from 'react';
import type { FilePlace, PropertyDefinition } from '@oxneer/api';
import { Skeleton, cn } from '@oxneer/ui';

import { isGroup, isList, itemOf, kindOf, propertiesOf } from '@/lib/attributes/definition';
import type { PropertyValues } from '@/lib/attributes/form-values';

import { AttrValue } from './AttrValue';
import { AttrValueGroupSection } from './AttrValueGroup';
import { isHidden, listAttrsOf, shownLabelOf } from './AttrValueParts';
import { AttrValuesProvider } from './AttrValuesContext';

interface AttrValuesProps {
  /** The properties of the revision the record was written with, in their order. */
  definitions: PropertyDefinition[];
  /** The record's values by property name, as the backend answers them and `AttrForm` holds them. */
  values: PropertyValues;
  /** Where the files of `FILE` properties are read from. Without it a file is not shown. */
  filePlace?: FilePlace | null;
  /** The heading over the single values: the name of the catalogue or the form. */
  title?: string;
  className?: string;
}

/**
 * The values of a record, read-only: the single values and the lists in one card, two to a row,
 * then each group as a section of its own. It is the counterpart of `AttrForm` and reads the
 * same definitions and the same values; the `list:` attributes say how each value looks.
 */
export function AttrValues({
  definitions,
  values,
  filePlace = null,
  title,
  className,
}: AttrValuesProps) {
  const state = useMemo(() => ({ filePlace }), [filePlace]);
  const shown = definitions.filter((definition) => !isHidden(definition));
  const fields = shown.filter((definition) => !isGroup(definition));
  const sections = shown.filter(
    (definition) =>
      isGroup(definition) && listAttrsOf(definition)['list:composite.layout'] !== 'hidden',
  );
  if (fields.length === 0 && sections.length === 0) return null;

  return (
    <AttrValuesProvider value={state}>
      <div data-slot="attr-values" className={cn('space-y-4', className)}>
        {fields.length > 0 && (
          <section className="space-y-4 rounded-xl border border-border bg-card p-5">
            {title && (
              <h2 className="border-b border-border pb-2 text-sm font-semibold text-foreground">
                {title}
              </h2>
            )}
            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
              {fields.map((definition) => (
                <Field
                  key={definition.name}
                  definition={definition}
                  value={values[definition.name]}
                />
              ))}
            </dl>
          </section>
        )}

        {sections.map((definition) => (
          <AttrValueGroupSection
            key={definition.name}
            definition={definition}
            value={values[definition.name]}
          />
        ))}
      </div>
    </AttrValuesProvider>
  );
}

function Field({ definition, value }: { definition: PropertyDefinition; value: unknown }) {
  return (
    <div
      data-slot="attr-value-field"
      data-path={definition.name}
      className={cn('min-w-0', takesTheWholeRow(definition) && 'sm:col-span-2')}
    >
      <dt
        className={cn(
          'mb-1 text-xs font-medium text-muted-foreground',
          // A hidden label is still what a screen reader names the value by.
          shownLabelOf(definition) === null && 'sr-only',
        )}
      >
        {definition.label}
      </dt>
      <dd className="min-w-0">
        <AttrValue definition={definition} label={definition.label} value={value} />
      </dd>
    </div>
  );
}

/** `list:span` says it; otherwise what is wide by its nature takes the row. */
function takesTheWholeRow(definition: PropertyDefinition): boolean {
  const attrs = listAttrsOf(definition);
  if (attrs['list:span'] === 'full') return true;
  if (attrs['list:span'] === 'auto') return false;

  const item = itemOf(definition);
  const isListOfGroups = isList(definition) && item !== null && propertiesOf(item).length > 0;
  if (isListOfGroups) return true;

  const kind = kindOf(definition);
  if (kind === 'FILE' || kind === 'ADDRESS') return true;

  // The form's own hints of a long text, which `resolveAttrs` leaves to the form.
  const written = definition.attributes ?? {};
  return (
    written['ui:multiline'] === 'true' ||
    written['ui:component'] === 'textarea' ||
    attrs['list:display'] === 'multiline' ||
    attrs['list:display'] === 'image-grid'
  );
}

/** What stands in for the values while the record or its definition is read. */
export function AttrValuesSkeleton({ fields = 6 }: { fields?: number }) {
  return (
    <div
      data-slot="attr-values-skeleton"
      aria-hidden
      className="space-y-4 rounded-xl border border-border bg-card p-5"
    >
      <Skeleton className="h-5 w-40" />
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        {Array.from({ length: fields }, (_, index) => (
          <div key={index} className="space-y-1.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-40" />
          </div>
        ))}
      </div>
    </div>
  );
}
