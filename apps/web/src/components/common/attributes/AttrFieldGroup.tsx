'use client';

import type { PropertyDefinition } from '@oxneer/api';
import { cn } from '@oxneer/ui';

import { propertiesOf, shapeOf } from '@/lib/attributes/definition';
import { asMap, hasErrorAt, pathOf, type PropertyValues } from '@/lib/attributes/form-values';
import { resolveAttrs } from '@/lib/attributes/protocol';

import { AttrField, type AttrFieldProps } from './AttrField';
import { useAttrForm } from './AttrFormContext';
import { COLUMN_CLASSES, SectionShell } from './AttrFieldParts';

/** A group: a section with a field for each of its properties. Its value is a map by their names. */
export function AttrFieldGroup({ definition, path, value }: AttrFieldProps) {
  const { errors } = useAttrForm();
  const attrs = resolveAttrs(definition.attributes ?? undefined, 'form', 'GROUP');

  return (
    <SectionShell
      title={definition.label}
      // A group is never required; its properties say so one by one.
      required={false}
      helper={attrs['form:helper-text']}
      collapsible={attrs['form:collapsible']}
      error={errors[path]}
      hasErrorInside={hasErrorAt(errors, path)}
    >
      <GroupFields
        properties={propertiesOf(definition)}
        path={path}
        values={asMap(value)}
        columns={attrs['form:columns']}
        className="px-4 py-4"
      />
    </SectionShell>
  );
}

interface GroupFieldsProps {
  properties: PropertyDefinition[];
  /** The path of the group or of the list entry the fields belong to. */
  path: string;
  values: PropertyValues;
  columns?: string;
  className?: string;
}

/** The fields of a group, or of one entry of a list of groups. */
export function GroupFields({
  properties,
  path,
  values,
  columns = '1',
  className,
}: GroupFieldsProps) {
  if (properties.length === 0) {
    return <p className={cn('text-xs text-muted-foreground', className)}>No fields to fill.</p>;
  }
  return (
    <div className={cn('grid grid-cols-1 gap-4', COLUMN_CLASSES[columns], className)}>
      {properties.map((property) => (
        <div
          key={property.name}
          // A section takes the whole row; it would be cramped in one column of several.
          className={cn(shapeOf(property) !== 'VALUE' && 'col-span-full')}
        >
          <AttrField
            definition={property}
            path={pathOf(path, property.name)}
            value={values[property.name]}
          />
        </div>
      ))}
    </div>
  );
}
