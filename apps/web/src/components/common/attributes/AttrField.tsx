'use client';

import type { PropertyDefinition } from '@oxneer/api';

import { shapeOf } from '@/lib/attributes/definition';

import { AttrFieldGroup } from './AttrFieldGroup';
import { AttrFieldList } from './AttrFieldList';
import { AttrFieldValue } from './AttrFieldValue';

export interface AttrFieldProps {
  definition: PropertyDefinition;
  /** The property's path among the record's values: `company.name`, `references[0].name`. */
  path: string;
  value: unknown;
}

/**
 * One property of a definition as a form field, inside an `AttrForm`: a group is a section of
 * its properties, a list a section of its entries, and every other data type one control.
 */
export function AttrField(props: AttrFieldProps) {
  switch (shapeOf(props.definition)) {
    case 'GROUP':
      return <AttrFieldGroup {...props} />;
    case 'LIST':
      return <AttrFieldList {...props} />;
    case 'VALUE':
      return <AttrFieldValue {...props} />;
  }
}
