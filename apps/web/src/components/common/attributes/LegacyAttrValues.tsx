'use client';

import { useMemo } from 'react';
import type { PropertyDef } from '@oxneer/api/legacy';

import { definitionOfLegacy } from '@/lib/attributes/legacy';

import { AttrValues } from './AttrValues';

interface LegacyAttrPropertySectionsProps {
  defs: PropertyDef[];
  values: Record<string, unknown>;
  title?: string;
}

/**
 * The values of a record under properties of the model of before, for the screens that still
 * hold it (the listing's detail and the builders' preview, track 50): shown through the same
 * views, without a place for files. Deleted with the last of those screens (T00-90).
 */
export function LegacyAttrPropertySections({
  defs,
  values,
  title,
}: LegacyAttrPropertySectionsProps) {
  const definitions = useMemo(() => defs.map(definitionOfLegacy), [defs]);
  return <AttrValues definitions={definitions} values={values} title={title} />;
}
