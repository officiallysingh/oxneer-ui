'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { FilePlace, PropertyDefinition } from '@oxneer/api';
import { Skeleton, cn } from '@oxneer/ui';

import ErrorAlert from '@/components/common/admin/ErrorAlert';
import {
  errorsWithoutField,
  type PropertyErrors,
  type PropertyValues,
} from '@/lib/attributes/form-values';

import { GroupFields } from './AttrFieldGroup';
import { AttrFormProvider, useSetValueAt } from './AttrFormContext';

const NO_ERRORS: PropertyErrors = {};

interface AttrFormProps {
  /** The properties of the revision the record is written with, in their order. */
  definitions: PropertyDefinition[];
  /** The record's values by property name (`initialValuesOf` for a new record). */
  values: PropertyValues;
  onChange: (values: PropertyValues) => void;
  /** The backend's sentence for each refused property, by its path (`propertyErrorsOf`). */
  errors?: PropertyErrors;
  /** Where the files of `FILE` properties are kept. Without it no file can be chosen. */
  filePlace?: FilePlace | null;
  disabled?: boolean;
  className?: string;
}

/**
 * The fields of a definition: a participant's form, a listing's catalogue. It holds no state:
 * the screen keeps the values, sends them (`valuesToSend`) and gives back what the backend
 * refused. The refusals are shown at their fields, and the first of them gets the cursor.
 */
export function AttrForm({
  definitions,
  values,
  onChange,
  errors = NO_ERRORS,
  filePlace = null,
  disabled = false,
  className,
}: AttrFormProps) {
  const fields = useRef<HTMLDivElement>(null);
  const setValueAt = useSetValueAt(values, onChange);
  const state = useMemo(
    () => ({ errors, filePlace, disabled, setValueAt }),
    [errors, filePlace, disabled, setValueAt],
  );
  const elsewhere = errorsWithoutField(errors, definitions, values);

  useEffect(() => {
    if (Object.keys(errors).length === 0) return;
    fields.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  if (definitions.length === 0) {
    return <p className="py-4 text-sm text-muted-foreground">This form has no fields.</p>;
  }

  return (
    <AttrFormProvider value={state}>
      <div ref={fields} data-slot="attr-form" className={cn('space-y-4', className)}>
        {elsewhere.map((message) => (
          <ErrorAlert key={message} message={message} />
        ))}
        <GroupFields properties={definitions} path="" values={values} />
      </div>
    </AttrFormProvider>
  );
}

/** What stands in for the form while its definition is read. */
export function AttrFormSkeleton({ fields = 4 }: { fields?: number }) {
  return (
    <div data-slot="attr-form-skeleton" aria-hidden className="space-y-4">
      {Array.from({ length: fields }, (_, index) => (
        <div key={index} className="space-y-1.5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
    </div>
  );
}
