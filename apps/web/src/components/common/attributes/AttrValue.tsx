'use client';

import type { PropertyDefinition } from '@oxneer/api';

import { shapeOf } from '@/lib/attributes/definition';
import { hasNothingToShow } from '@/lib/attributes/values';

import { AttrValueGroup } from './AttrValueGroup';
import { AttrValueList } from './AttrValueList';
import { Empty, listAttrsOf, type AttrValueProps } from './AttrValueParts';
import { AttrValueScalar } from './AttrValueScalar';

/**
 * One stored value as a page shows it, by the shape of its definition: a group's values, a
 * list's entries, or one value in the look its `list:` attributes ask for. It reads the value
 * the form (`AttrField`) wrote: by property name, a map for a group, an array for a list.
 */
export function AttrValue({ definition, label, value }: AttrValueProps) {
  const attrs = listAttrsOf(definition);

  switch (shapeOf(definition)) {
    case 'GROUP':
      return <AttrValueGroup definition={definition} value={value} attrs={attrs} />;
    case 'LIST':
      return (
        <AttrValueList
          definition={definition as PropertyDefinition}
          label={label}
          value={value}
          attrs={attrs}
        />
      );
    default:
      if (hasNothingToShow(value)) return <Empty text={attrs['list:empty']} />;
      return <AttrValueScalar definition={definition} label={label} value={value} attrs={attrs} />;
  }
}
