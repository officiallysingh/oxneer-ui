'use client';

import { useId, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { ItemDefinition } from '@oxneer/api';
import { Button } from '@oxneer/ui';

import Tip from '@/components/common/admin/Tip';
import { isGroup, isRequired, itemOf, propertiesOf, ruleOf } from '@/lib/attributes/definition';
import { asList, asMap, hasErrorAt, itemPathOf, textOf } from '@/lib/attributes/form-values';
import { resolveAttrs } from '@/lib/attributes/protocol';

import { AttrControl } from './AttrControl';
import type { AttrFieldProps } from './AttrField';
import { GroupFields } from './AttrFieldGroup';
import { useAttrForm } from './AttrFormContext';
import { FieldError, SectionShell, numberOf } from './AttrFieldParts';

/** The title of an entry: the designer's pattern ("{name}, {n}") filled in, else "Brands 2". */
function titleOfEntry(
  pattern: string | undefined,
  listLabel: string,
  index: number,
  entry: unknown,
): string {
  const numbered = `${listLabel} ${index + 1}`;
  if (!pattern) return numbered;
  const values = asMap(entry);
  const filled = pattern.replace(/\{(\w+)\}/g, (_whole, key: string) =>
    key === 'n' ? String(index + 1) : textOf(values[key]),
  );
  return filled.trim() || numbered;
}

function swapped<T>(list: readonly T[], one: number, other: number): T[] {
  const next = [...list];
  [next[one], next[other]] = [next[other] as T, next[one] as T];
  return next;
}

/**
 * A key for each entry that stays with it when entries are moved or removed, so that what an
 * entry has going on (an upload, an open dropdown) stays with it and not with its place.
 */
function useEntryKeys(count: number) {
  const [kept, setKept] = useState<number[]>(() => Array.from({ length: count }, (_, at) => at));
  // The list was replaced from outside (read again): its entries are new ones.
  const keys = kept.length === count ? kept : Array.from({ length: count }, (_, at) => at);
  return {
    keys,
    added: () => setKept([...keys, Math.max(-1, ...keys) + 1]),
    removed: (index: number) => setKept(keys.filter((_key, at) => at !== index)),
    moved: (index: number, target: number) => setKept(swapped(keys, index, target)),
  };
}

/** A list: a section with one entry per item, which the person adds, removes and moves. */
export function AttrFieldList({ definition, path, value }: AttrFieldProps) {
  const { errors, disabled, setValueAt } = useAttrForm();
  const controlId = useId();
  const item = itemOf(definition);
  const entries = asList(value);
  const entryKeys = useEntryKeys(entries.length);
  // An entry that is one value takes the list's own attributes: where to put a prefix, which widget.
  const attrs = resolveAttrs({ ...definition.attributes, ...item?.attributes }, 'form', 'LIST');
  const locked = disabled || attrs['form:readonly'] === 'true';
  const size = ruleOf(definition, 'SIZE');
  const fewest = numberOf(attrs['form:min-items']) ?? size?.min ?? 0;
  const most = numberOf(attrs['form:max-items']) ?? size?.max;
  const canAdd = !locked && item !== null && (most === undefined || entries.length < most);
  const canRemove = !locked && entries.length > fewest;

  function add() {
    entryKeys.added();
    setValueAt(path, [...entries, item && isGroup(item) ? {} : '']);
  }
  function remove(index: number) {
    entryKeys.removed(index);
    setValueAt(
      path,
      entries.filter((_entry, at) => at !== index),
    );
  }
  function move(index: number, by: -1 | 1) {
    // The buttons of the first and the last entry are disabled, so the target is an entry.
    const target = index + by;
    entryKeys.moved(index, target);
    setValueAt(path, swapped(entries, index, target));
  }

  const count = countOf(entries.length, fewest, most);

  return (
    <SectionShell
      title={definition.label}
      required={isRequired(definition)}
      helper={attrs['form:helper-text']}
      collapsible={attrs['form:collapsible']}
      error={errors[path]}
      hasErrorInside={hasErrorAt(errors, path)}
      actions={
        <div className="flex items-center gap-2">
          {count && <span className="text-xs tabular-nums text-muted-foreground">{count}</span>}
          {!locked && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={add}
              disabled={!canAdd}
              className="h-7 gap-1 px-2 text-xs text-primary hover:text-primary"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden />
              {attrs['form:add-label'] || 'Add item'}
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-2 px-4 py-4">
        {entries.length === 0 && (
          <p className="rounded-md border border-dashed border-border bg-muted/10 py-4 text-center text-xs text-muted-foreground">
            Nothing added yet.
          </p>
        )}
        {item &&
          entries.map((entry, index) => {
            const entryPath = itemPathOf(path, index);
            const title = titleOfEntry(attrs['form:item-label'], definition.label, index, entry);
            return (
              <div
                key={entryKeys.keys[index]}
                data-slot="attr-field-entry"
                data-path={entryPath}
                className="space-y-3 rounded-md border border-border bg-background p-3"
              >
                <div className="flex items-center gap-1">
                  <span className="flex-1 truncate text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {title}
                  </span>
                  {!locked && (
                    <EntryActions
                      title={title}
                      isFirst={index === 0}
                      isLast={index === entries.length - 1}
                      canRemove={canRemove}
                      onMove={(by) => move(index, by)}
                      onRemove={() => remove(index)}
                    />
                  )}
                </div>
                <Entry
                  item={item}
                  path={entryPath}
                  title={title}
                  attrs={attrs}
                  value={entry}
                  id={`${controlId}-${entryKeys.keys[index]}`}
                />
              </div>
            );
          })}
      </div>
    </SectionShell>
  );
}

function countOf(entries: number, fewest: number, most: number | undefined): string | null {
  if (most !== undefined) return `${entries} / ${most}`;
  return fewest > 0 ? `At least ${fewest}` : null;
}

interface EntryProps {
  item: ItemDefinition;
  path: string;
  title: string;
  attrs: Readonly<Record<string, string>>;
  value: unknown;
  id: string;
}

/** One entry: the fields of a group, or the one control of a single value. */
function Entry({ item, path, title, attrs, value, id }: EntryProps) {
  const { errors, disabled, setValueAt } = useAttrForm();
  const error = errors[path];
  const errorId = `${id}-error`;

  if (isGroup(item)) {
    return (
      <>
        <GroupFields properties={propertiesOf(item)} path={path} values={asMap(value)} />
        <FieldError id={errorId} message={error} />
      </>
    );
  }
  return (
    <div data-slot="attr-field" data-path={path} className="space-y-1">
      <AttrControl
        definition={item}
        label={title}
        attrs={attrs}
        value={value}
        // An entry stays an entry when it is emptied: the person removes it with its button.
        onChange={(next) => setValueAt(path, next ?? '')}
        id={id}
        describedBy={error ? errorId : undefined}
        required={isRequired(item)}
        invalid={Boolean(error)}
        readOnly={attrs['form:readonly'] === 'true'}
        disabled={disabled}
      />
      <FieldError id={errorId} message={error} />
    </div>
  );
}

interface EntryActionsProps {
  title: string;
  isFirst: boolean;
  isLast: boolean;
  canRemove: boolean;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}

function EntryActions({ title, isFirst, isLast, canRemove, onMove, onRemove }: EntryActionsProps) {
  return (
    <>
      <Tip label="Move up">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          aria-label={`Move ${title} up`}
          disabled={isFirst}
          onClick={() => onMove(-1)}
        >
          <ArrowUp className="h-3.5 w-3.5" aria-hidden />
        </Button>
      </Tip>
      <Tip label="Move down">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          aria-label={`Move ${title} down`}
          disabled={isLast}
          onClick={() => onMove(1)}
        >
          <ArrowDown className="h-3.5 w-3.5" aria-hidden />
        </Button>
      </Tip>
      <Tip label="Remove">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground hover:text-destructive"
          aria-label={`Remove ${title}`}
          disabled={!canRemove}
          onClick={onRemove}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden />
        </Button>
      </Tip>
    </>
  );
}
