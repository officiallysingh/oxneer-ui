import type { Component } from '@oxneer/api';

import { TagList } from '@/components/common/admin/TagList';

const FIELDS_NAMED = 3;

/** "4 fields: Brand, Display, Colours +1". */
export function FieldsSummary({ component }: { component: Component }) {
  const labels = component.properties.map((property) => property.label);
  const count = labels.length;
  const more = count - FIELDS_NAMED;

  return (
    <span className="text-[13.5px] text-muted-foreground">
      <span className="font-semibold tabular-nums text-foreground">{count}</span>{' '}
      {count === 1 ? 'field' : 'fields'}: {labels.slice(0, FIELDS_NAMED).join(', ')}
      {more > 0 && ` +${more}`}
    </span>
  );
}

export function ComponentTags({ component }: { component: Component }) {
  if (component.tags.length === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <TagList
      tags={component.tags.map((tag) => ({ id: tag, label: tag }))}
      variant="muted"
      max={3}
    />
  );
}
