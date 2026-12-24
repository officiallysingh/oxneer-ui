'use client';

import { cn } from '@oxneer/ui';
import type { ItemDefinition, PropertyDefinition } from '@oxneer/api';

import { itemOf, propertiesOf } from '@/lib/attributes/definition';
import { asMap } from '@/lib/attributes/form-values';
import { hasNothingToShow } from '@/lib/attributes/values';

import { AttrValue } from './AttrValue';
import { Empty, Separator, isHidden, listAttrsOf, type AttrValueViewProps } from './AttrValueParts';

const ITEM_STYLE: Record<string, string> = {
  flat: '',
  card: 'rounded-lg bg-muted/30 p-3',
  bordered: 'rounded-lg border border-border/60 p-3',
  separated: 'py-2 first:pt-0 last:pb-0',
};

/** What the entries of one list are shown with. */
interface EntryShape {
  /** The properties of each entry that are shown, where the list is one of groups. */
  columns: PropertyDefinition[];
  /** What each entry is. For a single value it carries the list's attributes under its own. */
  item: ItemDefinition;
  /** The list's label: a single value has none of its own. */
  label: string;
}

interface AttrValueListProps extends AttrValueViewProps {
  definition: PropertyDefinition;
}

/** The entries of a list, laid out as `list:list.layout` asks. The empty entries are left out. */
export function AttrValueList({ definition, label, value, attrs }: AttrValueListProps) {
  const item = itemOf(definition);
  const entries = entriesOf(value);
  if (!item || entries.length === 0) return <Empty text={attrs['list:empty']} />;

  const columns = propertiesOf(item).filter((property) => !isHidden(property));
  const isOfGroups = columns.length > 0;
  const shape: EntryShape = {
    columns,
    // The same rule as in the form: what the item says counts over what the list says.
    item: isOfGroups
      ? item
      : { ...item, attributes: { ...definition.attributes, ...item.attributes } },
    label,
  };
  const layout = attrs['list:list.layout'] ?? (isOfGroups ? 'cards' : 'inline');
  const itemStyle = attrs['list:list.item-style'] ?? (isOfGroups ? 'bordered' : 'flat');

  if (layout === 'table' && isOfGroups) return <EntriesTable entries={entries} shape={shape} />;

  if (layout === 'bullets' || layout === 'numbered') {
    const ListTag = layout === 'numbered' ? 'ol' : 'ul';
    return (
      <ListTag
        className={cn(
          'space-y-1 pl-5 text-sm marker:text-muted-foreground',
          layout === 'numbered' ? 'list-decimal' : 'list-disc',
        )}
      >
        {entries.map((entry, index) => (
          <li key={index}>
            <Entry entry={entry} shape={shape} inline />
          </li>
        ))}
      </ListTag>
    );
  }

  if (layout === 'inline') {
    return (
      <div className="flex flex-wrap gap-1.5">
        {entries.map((entry, index) => (
          <span key={index} className="min-w-0">
            <Entry entry={entry} shape={shape} inline asChip />
          </span>
        ))}
      </div>
    );
  }

  // cards, compact
  return (
    <div
      className={cn(
        layout === 'compact' ? 'space-y-1' : 'space-y-2',
        itemStyle === 'separated' && 'space-y-0 divide-y divide-border/50',
      )}
    >
      {entries.map((entry, index) => (
        <div key={index} className={cn('min-w-0', ITEM_STYLE[itemStyle])}>
          <Entry entry={entry} shape={shape} inline={layout === 'compact'} />
        </div>
      ))}
    </div>
  );
}

/** A record written before the property became a list holds one value: it is the only entry. */
function entriesOf(value: unknown): unknown[] {
  const entries = Array.isArray(value) ? value : [value];
  return entries.filter((entry) => !hasNothingToShow(entry));
}

interface EntryProps {
  entry: unknown;
  shape: EntryShape;
  /** In one line: a group's values one after another. */
  inline?: boolean;
  /** A single value in a rounded chip, unless it has a look of its own (`list:display`). */
  asChip?: boolean;
}

function Entry({ entry, shape, inline = false, asChip = false }: EntryProps) {
  const isGroupEntry = shape.columns.length > 0 && typeof entry === 'object';
  if (isGroupEntry && inline) return <EntryInOneLine entry={entry} columns={shape.columns} />;
  if (isGroupEntry) return <EntryFields entry={entry} columns={shape.columns} />;

  const single = <AttrValue definition={shape.item} label={shape.label} value={entry} />;
  if (!asChip || listAttrsOf(shape.item)['list:display']) return single;
  return (
    <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs text-foreground">
      {single}
    </span>
  );
}

interface GroupEntryProps {
  entry: unknown;
  columns: PropertyDefinition[];
}

function EntryInOneLine({ entry, columns }: GroupEntryProps) {
  const values = asMap(entry);
  const filled = columns.filter((column) => !hasNothingToShow(values[column.name]));
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1">
      {filled.map((column, index) => (
        <span key={column.name} className="inline-flex items-baseline gap-1">
          {index > 0 && <Separator />}
          <span className="text-muted-foreground">{column.label}:</span>
          <AttrValue definition={column} label={column.label} value={values[column.name]} />
        </span>
      ))}
    </span>
  );
}

function EntryFields({ entry, columns }: GroupEntryProps) {
  const values = asMap(entry);
  return (
    <dl className="space-y-1.5">
      {columns.map((column) => (
        <div
          key={column.name}
          className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-2"
        >
          <dt className="text-xs text-muted-foreground sm:w-28 sm:shrink-0">{column.label}</dt>
          <dd className="min-w-0 flex-1">
            <AttrValue definition={column} label={column.label} value={values[column.name]} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A list of groups as a table. On a phone a table of several columns does not fit: cards. */
function EntriesTable({ entries, shape }: { entries: unknown[]; shape: EntryShape }) {
  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-border/60 sm:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr>
              {shape.columns.map((column) => (
                <th
                  key={column.name}
                  scope="col"
                  className="px-3 py-2 text-left text-xs font-medium text-muted-foreground"
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {entries.map((entry, index) => (
              <tr key={index}>
                {shape.columns.map((column) => (
                  <td key={column.name} className="px-3 py-2 align-top">
                    <AttrValue
                      definition={column}
                      label={column.label}
                      value={asMap(entry)[column.name]}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-2 sm:hidden">
        {entries.map((entry, index) => (
          <div key={index} className={ITEM_STYLE.bordered}>
            <EntryFields entry={entry} columns={shape.columns} />
          </div>
        ))}
      </div>
    </>
  );
}
