'use client';

import { useState } from 'react';
import type { DataTypeName } from '@oxneer/api';
import { AlertCircle, ArrowDown, ArrowUp, ChevronDown, ChevronRight, Trash2 } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { FormField } from '@/components/common/admin/FormField';
import { shapeOf } from '@/lib/attributes/definition';

import { shortTypeLabel } from '../../_lib/rule-labels';
import { fieldIdOf, useDefinitionEditor, useErrorAt, useHasErrorWithin } from '../../_context';
import {
  definitionsOf,
  itemWithDataType,
  nameFromLabel,
  propertyWithDataType,
  type ItemDraft,
  type PropertyDraft,
} from '../../_lib/property-draft';
import { AttributesEditor } from './AttributesEditor';
import { DefaultValueField, takesDefaultValue } from './DefaultValueField';
import { IconAction, SelectField } from './EditorParts';
import { PropertyList } from './PropertyList';
import { RulesEditor } from './RulesEditor';

interface PropertyCardProps {
  /** Where the field is held: `properties.2`, or `properties.2.properties.0` inside a group. */
  path: string;
  draft: PropertyDraft;
  /** Its place among the fields beside it, from 1. */
  position: number;
  /** How many fields there are beside it, itself included. */
  count: number;
  onChange: (draft: PropertyDraft) => void;
  onRemove: () => void;
  onMove: (by: -1 | 1) => void;
}

/** One field of a definition: a line that opens onto its settings. */
export function PropertyCard({
  path,
  draft,
  position,
  count,
  onChange,
  onRemove,
  onMove,
}: PropertyCardProps) {
  const { disabled, dataTypes } = useDefinitionEditor();
  // A field that was just added opens to be filled in; a saved one stays one line until asked.
  const [opened, setOpened] = useState(draft.name === '' && draft.label === '');
  const hasProblem = useHasErrorWithin(path);
  // What is wrong must be seen: a field with a problem stays open until it is put right.
  const isOpen = opened || hasProblem;
  const panelId = `${fieldIdOf(path)}-settings`;
  const called = draft.label.trim() || draft.name.trim() || `Field ${position}`;
  const typeLabel = dataTypes.find((type) => type.name === draft.dataType)?.label ?? draft.dataType;
  const Chevron = isOpen ? ChevronDown : ChevronRight;

  return (
    <li className="rounded-md border border-border bg-card">
      <div className="flex items-center gap-1 py-1 pl-1 pr-1.5">
        <Button
          type="button"
          variant="ghost"
          onClick={() => setOpened(!isOpen)}
          aria-expanded={isOpen}
          aria-controls={isOpen ? panelId : undefined}
          className="h-auto min-h-11 min-w-0 flex-1 justify-start gap-2 whitespace-normal px-2 py-1.5 text-left font-normal hover:bg-muted hover:text-foreground md:min-h-9"
        >
          <Chevron aria-hidden className="shrink-0 text-muted-foreground" />
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span className="min-w-0 break-words text-sm font-medium text-foreground">
              {called}
            </span>
            {draft.name.trim() && (
              <span className="font-mono text-xs text-muted-foreground">{draft.name.trim()}</span>
            )}
            <span className="rounded border border-border px-1.5 py-0.5 text-[11px] leading-none text-muted-foreground">
              {summaryOfType(draft, typeLabel)}
            </span>
            {hasProblem && (
              <span className="flex items-center gap-1 text-xs text-destructive">
                <AlertCircle aria-hidden className="h-3.5 w-3.5" />
                Needs attention
              </span>
            )}
          </span>
        </Button>
        <IconAction
          icon={ArrowUp}
          tip="Move up"
          label={`Move ${called} up`}
          disabled={disabled || position === 1}
          onClick={() => onMove(-1)}
        />
        <IconAction
          icon={ArrowDown}
          tip="Move down"
          label={`Move ${called} down`}
          disabled={disabled || position === count}
          onClick={() => onMove(1)}
        />
        <IconAction
          icon={Trash2}
          tip="Remove field"
          label={`Remove ${called}`}
          tone="danger"
          disabled={disabled}
          onClick={onRemove}
        />
      </div>

      {isOpen && (
        <div id={panelId} className="space-y-5 border-t border-border p-3 sm:p-4">
          <PropertyIdentity path={path} draft={draft} onChange={onChange} />
          <ValueSettings
            path={path}
            item={draft}
            rulesTitle={draft.dataType === 'LIST' ? 'Rules of the list' : 'Rules'}
            onChange={(item) => onChange({ ...draft, ...item })}
          />
          {draft.items && (
            <ListEntrySettings
              path={`${path}.items`}
              item={draft.items}
              onChange={(items) => onChange({ ...draft, items })}
            />
          )}
          {takesDefaultValue(draft) && (
            <DefaultValueField
              draft={draft}
              onChange={(defaultValue) => onChange({ ...draft, defaultValue })}
            />
          )}
          <AttributesEditor
            shape={shapeOf(definitionsOf([draft])[0]!)}
            attributes={draft.attributes}
            onChange={(attributes) => onChange({ ...draft, attributes })}
          />
        </div>
      )}
    </li>
  );
}

/** "Text", "Group of 3 fields", "List of Text". */
function summaryOfType(draft: PropertyDraft, typeLabel: string): string {
  if (draft.dataType === 'GROUP') {
    const count = draft.properties.length;
    return `Group of ${count} ${count === 1 ? 'field' : 'fields'}`;
  }
  if (draft.dataType === 'LIST' && draft.items) {
    return draft.items.dataType === 'GROUP' ? 'List of groups' : 'List';
  }
  return shortTypeLabel(typeLabel);
}

interface PropertyIdentityProps {
  path: string;
  draft: PropertyDraft;
  onChange: (draft: PropertyDraft) => void;
}

/** What the field is called, the key of its value, and what kind of value it is. */
function PropertyIdentity({ path, draft, onChange }: PropertyIdentityProps) {
  const { disabled, dataTypes } = useDefinitionEditor();
  const labelProblem = useErrorAt(`${path}.label`);
  const nameProblem = useErrorAt(`${path}.name`);
  // Until a name is typed it follows the label, so that most fields need only a label.
  const suggestName = () => {
    if (draft.name.trim() === '') onChange({ ...draft, name: nameFromLabel(draft.label) });
  };

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <FormField
        id={fieldIdOf(`${path}.label`)}
        label="Label"
        required
        value={draft.label}
        onChange={(label) => onChange({ ...draft, label })}
        onBlur={suggestName}
        error={labelProblem}
        disabled={disabled}
        maxLength={100}
        placeholder="Screen size"
        autoComplete="off"
        hint="What people read beside the field."
      />
      <FormField
        id={fieldIdOf(`${path}.name`)}
        label="Name"
        required
        value={draft.name}
        onChange={(name) => onChange({ ...draft, name })}
        error={nameProblem}
        disabled={disabled}
        placeholder="screenSize"
        autoComplete="off"
        inputClassName="font-mono"
        hint="The key its value is saved under: letters, digits, _ and -."
      />
      <SelectField<DataTypeName>
        id={fieldIdOf(`${path}.dataType`)}
        label="Type of value"
        value={draft.dataType}
        options={dataTypes.map((type) => ({ value: type.name, label: type.label }))}
        onChange={(dataType) => onChange(propertyWithDataType(draft, dataType))}
        disabled={disabled}
      />
    </div>
  );
}

interface ValueSettingsProps {
  path: string;
  item: ItemDraft;
  rulesTitle: string;
  onChange: (item: ItemDraft) => void;
}

/** What a field and the entry of a list share: the fields of a group, or the rules of a value. */
function ValueSettings({ path, item, rulesTitle, onChange }: ValueSettingsProps) {
  if (item.dataType === 'GROUP') {
    return (
      <PropertyList
        path={`${path}.properties`}
        drafts={item.properties}
        onChange={(properties) => onChange({ ...item, properties })}
        nested
      />
    );
  }
  return (
    <RulesEditor
      path={`${path}.validators`}
      dataType={item.dataType}
      title={rulesTitle}
      rules={item.validators}
      onChange={(validators) => onChange({ ...item, validators })}
    />
  );
}

interface ListEntrySettingsProps {
  /** Where the list's item is held: `properties.3.items`. */
  path: string;
  item: ItemDraft;
  onChange: (item: ItemDraft) => void;
}

/** What each entry of a list is: one value with its rules, or a group of fields. Never a list. */
function ListEntrySettings({ path, item, onChange }: ListEntrySettingsProps) {
  const { disabled, dataTypes } = useDefinitionEditor();
  const entryTypes = dataTypes.filter((type) => type.name !== 'LIST');

  return (
    <div className="space-y-4 rounded-md border border-dashed border-border p-3 sm:p-4">
      <div className="md:max-w-[50%] md:pr-2">
        <SelectField<DataTypeName>
          id={fieldIdOf(`${path}.dataType`)}
          label="Each entry is"
          value={item.dataType}
          options={entryTypes.map((type) => ({ value: type.name, label: type.label }))}
          onChange={(dataType) => onChange(itemWithDataType(item, dataType))}
          disabled={disabled}
          hint="People add as many entries as the rules of the list allow."
        />
      </div>
      <ValueSettings path={path} item={item} rulesTitle="Rules of each entry" onChange={onChange} />
    </div>
  );
}
