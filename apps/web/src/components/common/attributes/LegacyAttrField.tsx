'use client';

import { useCallback, useMemo } from 'react';
import type { PropertyDef } from '@oxneer/api/legacy';

import type { PropertyValues } from '@/lib/attributes/form-values';
import { definitionOfLegacy } from '@/lib/attributes/legacy';

import { AttrField } from './AttrField';
import { AttrFormProvider, useSetValueAt } from './AttrFormContext';

interface LegacyAttrFieldProps {
  prop: PropertyDef;
  value: unknown;
  onChange: (value: unknown) => void;
  disabled?: boolean;
}

/**
 * One property of the model of before, for the screens that still hold it (the listing form and
 * the builders' preview, track 50): shown through the same fields, without refusals and without
 * a place for files. Deleted with the last of those screens (T00-90).
 */
export function LegacyAttrField({ prop, value, onChange, disabled = false }: LegacyAttrFieldProps) {
  const definition = definitionOfLegacy(prop);
  const name = definition.name;
  const values = useMemo(() => ({ [name]: value }), [name, value]);
  const takeValues = useCallback((next: PropertyValues) => onChange(next[name]), [name, onChange]);
  const setValueAt = useSetValueAt(values, takeValues);

  return (
    <AttrFormProvider value={{ errors: {}, filePlace: null, disabled, setValueAt }}>
      <AttrField definition={definition} path={name} value={value} />
    </AttrFormProvider>
  );
}
