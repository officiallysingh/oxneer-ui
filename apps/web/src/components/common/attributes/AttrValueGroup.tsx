'use client';

import { cn } from '@oxneer/ui';
import type { PropertyDefinition } from '@oxneer/api';

import { isGroup, isList, propertiesOf, type ValueDefinition } from '@/lib/attributes/definition';
import { asMap } from '@/lib/attributes/form-values';
import { hasNothingToShow } from '@/lib/attributes/values';

import { AttrValue } from './AttrValue';
import {
  Empty,
  NAMED_ICONS,
  Separator,
  isHidden,
  listAttrsOf,
  shownLabelOf,
} from './AttrValueParts';

const LABEL_WIDTH: Record<string, string> = {
  sm: 'sm:w-24',
  md: 'sm:w-32',
  lg: 'sm:w-40',
  xl: 'sm:w-48',
  // What older definitions wrote: a Tailwind class.
  'w-20': 'sm:w-20',
  'w-24': 'sm:w-24',
  'w-28': 'sm:w-28',
  'w-32': 'sm:w-32',
  'w-36': 'sm:w-36',
  'w-40': 'sm:w-40',
  'w-44': 'sm:w-44',
  'w-48': 'sm:w-48',
};

const GAP: Record<string, string> = {
  tight: 'gap-2',
  normal: 'gap-3',
  loose: 'gap-5',
};

const GRID_COLUMNS: Record<string, string> = {
  '1': '',
  '2': 'sm:grid-cols-2',
  '3': 'sm:grid-cols-2 lg:grid-cols-3',
  '4': 'sm:grid-cols-2 lg:grid-cols-4',
  '5': 'sm:grid-cols-3 lg:grid-cols-5',
  '6': 'sm:grid-cols-3 lg:grid-cols-6',
};

/** One property of a group with its value. */
interface GroupRow {
  property: PropertyDefinition;
  value: unknown;
}

/** The properties of a group that are shown, each with its value in the group's map. */
function rowsOf(definition: ValueDefinition, value: unknown, withEmpty: boolean): GroupRow[] {
  const values = asMap(value);
  return propertiesOf(definition)
    .filter((property) => !isHidden(property))
    .map((property) => ({ property, value: values[property.name] }))
    .filter((row) => withEmpty || !hasNothingToShow(row.value));
}

interface AttrValueGroupProps {
  definition: ValueDefinition;
  value: unknown;
  attrs: Readonly<Record<string, string>>;
  /** Inside a section of its own: no border around it, the section's padding. */
  bare?: boolean;
}

/** The values of a group, laid out as `list:composite.layout` asks: a table of rows otherwise. */
export function AttrValueGroup({ definition, value, attrs, bare = false }: AttrValueGroupProps) {
  const layout = attrs['list:composite.layout'] ?? 'table';
  if (layout === 'hidden') return null;

  const rows = rowsOf(definition, value, attrs['list:composite.show-empty'] !== 'false');
  if (rows.length === 0) {
    return (
      <div className={cn(bare && 'px-5 py-3')}>
        <Empty text={attrs['list:empty']} />
      </div>
    );
  }

  const labelWidth = LABEL_WIDTH[attrs['list:composite.label-width'] ?? 'md'] ?? LABEL_WIDTH.md;

  if (layout === 'inline') return <InlineGroup rows={rows} bare={bare} />;
  if (layout === 'grid' || layout === 'card') {
    return (
      <GridGroup
        rows={rows}
        bare={bare}
        asCards={layout === 'card'}
        columns={GRID_COLUMNS[attrs['list:composite.columns'] ?? '2'] ?? GRID_COLUMNS['2']}
        gap={GAP[attrs['list:composite.gap'] ?? 'normal'] ?? GAP.normal}
      />
    );
  }
  if (layout === 'definition') {
    return <DefinitionGroup rows={rows} bare={bare} labelWidth={labelWidth} />;
  }
  return <TableGroup rows={rows} bare={bare} labelWidth={labelWidth} />;
}

/** A group as a section of its own on the page: its label as the heading, its values below. */
export function AttrValueGroupSection({
  definition,
  value,
}: {
  definition: PropertyDefinition;
  value: unknown;
}) {
  const attrs = listAttrsOf(definition);
  const Icon = NAMED_ICONS[attrs['list:composite.icon'] ?? ''];
  const filled = rowsOf(definition, value, false).length;

  return (
    <section
      data-slot="attr-value-section"
      data-path={definition.name}
      className="overflow-hidden rounded-xl border border-border bg-card"
    >
      <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-5 py-3">
        {Icon && (
          <span className="rounded-lg bg-primary/10 p-1.5 text-primary">
            <Icon className="h-4 w-4" aria-hidden />
          </span>
        )}
        <h3 className="text-sm font-semibold text-foreground">{definition.label}</h3>
        <span className="text-xs text-muted-foreground">
          · {filled} {filled === 1 ? 'field' : 'fields'}
        </span>
      </div>
      <AttrValueGroup definition={definition} value={value} attrs={attrs} bare />
    </section>
  );
}

function RowValue({ row }: { row: GroupRow }) {
  return <AttrValue definition={row.property} label={row.property.label} value={row.value} />;
}

/** `Width: 7.9 cm · Height: 16 cm`, the empty ones left out. */
function InlineGroup({ rows, bare }: { rows: GroupRow[]; bare: boolean }) {
  const filled = rows.filter((row) => !hasNothingToShow(row.value));
  return (
    <p className={cn('flex flex-wrap items-baseline gap-x-1 gap-y-1 text-sm', bare && 'px-5 py-3')}>
      {filled.map((row, index) => (
        <span key={row.property.name} className="inline-flex items-baseline gap-1">
          {index > 0 && <Separator />}
          {shownLabelOf(row.property) && (
            <span className="font-medium text-muted-foreground">{shownLabelOf(row.property)}:</span>
          )}
          <RowValue row={row} />
        </span>
      ))}
    </p>
  );
}

interface GridGroupProps {
  rows: GroupRow[];
  bare: boolean;
  asCards: boolean;
  columns: string | undefined;
  gap: string | undefined;
}

function GridGroup({ rows, bare, asCards, columns, gap }: GridGroupProps) {
  return (
    <div className={cn('grid grid-cols-1', columns, gap, bare && 'p-5')}>
      {rows.map((row) => (
        <div
          key={row.property.name}
          className={cn(
            'min-w-0 space-y-1',
            asCards && 'rounded-lg border border-border/60 bg-muted/20 p-3',
            // A group or a list inside needs the whole width.
            (isGroup(row.property) || isList(row.property)) && 'col-span-full',
          )}
        >
          {shownLabelOf(row.property) && (
            <span className="block text-xs font-medium text-muted-foreground">
              {shownLabelOf(row.property)}
            </span>
          )}
          <RowValue row={row} />
        </div>
      ))}
    </div>
  );
}

interface LabelledGroupProps {
  rows: GroupRow[];
  bare: boolean;
  labelWidth: string | undefined;
}

function DefinitionGroup({ rows, bare, labelWidth }: LabelledGroupProps) {
  return (
    <dl className={cn('space-y-2', bare && 'px-5 py-3')}>
      {rows.map((row) => (
        <div
          key={row.property.name}
          className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3"
        >
          <dt className={cn('text-xs font-medium text-muted-foreground sm:shrink-0', labelWidth)}>
            {shownLabelOf(row.property)}
          </dt>
          <dd className="min-w-0 flex-1">
            <RowValue row={row} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function TableGroup({ rows, bare, labelWidth }: LabelledGroupProps) {
  return (
    <dl
      className={cn(
        'divide-y divide-border/50',
        !bare && 'overflow-hidden rounded-lg border border-border/60',
      )}
    >
      {rows.map((row) => (
        <div
          key={row.property.name}
          className={cn(
            'flex flex-col gap-0.5 transition-colors hover:bg-muted/20 sm:flex-row sm:items-start sm:gap-4',
            bare ? 'px-5 py-2.5' : 'px-3 py-2',
          )}
        >
          <dt
            className={cn(
              'text-xs font-medium text-muted-foreground sm:shrink-0 sm:pt-0.5',
              labelWidth,
            )}
          >
            {shownLabelOf(row.property)}
          </dt>
          <dd className="min-w-0 flex-1">
            <RowValue row={row} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
