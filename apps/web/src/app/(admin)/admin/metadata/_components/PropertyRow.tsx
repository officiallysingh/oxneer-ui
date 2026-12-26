'use client';

import { useState, useCallback, useEffect } from 'react';
import { ChevronDown, ChevronUp, Trash2, Plus } from 'lucide-react';
import { Input, Label, Button, cn } from '@oxneer/ui';
import { metadataApi } from '@oxneer/api/legacy';
import type { PropertyDef, ValidatorDef, DataType, PropertyType } from '@oxneer/api/legacy';
import { ValidatorRow } from './ValidatorRow';
import { shapeOfLegacyType } from '@/lib/attributes/legacy';
import { AttributeEditor } from './AttributeEditor';
import { PROPERTY_TYPES, HAS_CHILDREN, emptyProperty, extractDataTypeKey } from './types';
import type { KV } from './types';

interface AttrRow {
  id: number;
  key: string;
  value: string;
}

let attrRowSeq = 0;
const nextRowId = () => ++attrRowSeq;

const toRows = (attrs: Record<string, string> | undefined): AttrRow[] =>
  Object.entries(attrs ?? {}).map(([key, value]) => ({ id: nextRowId(), key, value }));

/** First row wins when two rows share a key; rows without a key aren't saved yet. */
function rowsToAttrs(rows: AttrRow[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of rows) if (r.key && !(r.key in out)) out[r.key] = r.value;
  return out;
}

function sameAttrs(a: Record<string, string>, b: Record<string, string> | undefined): boolean {
  const bb = b ?? {};
  const ak = Object.keys(a);
  return ak.length === Object.keys(bb).length && ak.every((k) => a[k] === bb[k]);
}

interface PropertyRowProps {
  prop: PropertyDef;
  index: number;
  total: number;
  depth: number; // 0 = root, 1 = child, 2 = grandchild (max)
  dataTypes: KV[];
  onUpdate: (patch: Partial<PropertyDef>) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
}

export function PropertyRow({
  prop,
  index,
  total,
  depth,
  dataTypes,
  onUpdate,
  onRemove,
  onMove,
}: PropertyRowProps) {
  const [open, setOpen] = useState(depth === 0);
  const [nameTouched, setNameTouched] = useState(false);
  const [labelTouched, setLabelTouched] = useState(false);
  const [validatorOptions, setValidatorOptions] = useState<KV[]>([]);
  const [loadingValidators, setLoadingValidators] = useState(false);
  // Local rows keep stable positions, unsaved empty rows and duplicate keys while editing.
  const [attrRows, setAttrRows] = useState<AttrRow[]>(() => toRows(prop.attributes));

  // Re-sync when attributes change from outside this editor (e.g. form reset / load).
  useEffect(() => {
    setAttrRows((rows) =>
      sameAttrs(rowsToAttrs(rows), prop.attributes) ? rows : toRows(prop.attributes),
    );
  }, [prop.attributes]);

  const commitAttrRows = (rows: AttrRow[]) => {
    setAttrRows(rows);
    onUpdate({ attributes: rowsToAttrs(rows) });
  };

  const fetchValidators = useCallback(async (mt: string) => {
    if (!mt) return;
    setLoadingValidators(true);
    try {
      const result = await metadataApi.getValidatorsForDataType(mt as DataType);
      setValidatorOptions(result);
    } catch {
      setValidatorOptions([]);
    } finally {
      setLoadingValidators(false);
    }
  }, []);

  // Fetch validators on mount if dataType set
  useEffect(() => {
    const key = extractDataTypeKey(prop.dataType);
    if (key) fetchValidators(key);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDataTypeChange = (mt: string) => {
    onUpdate({ dataType: mt as DataType, validators: [] });
    fetchValidators(mt);
  };

  const addValidator = () => {
    const firstType = validatorOptions[0]?.key;
    if (!firstType) return; // no options loaded yet — guard already on button
    onUpdate({
      validators: [...(prop.validators ?? []), { type: firstType, message: '' }],
    });
  };

  const updateValidator = (vi: number, patch: Partial<ValidatorDef>) =>
    onUpdate({
      validators: (prop.validators ?? []).map((v, i) => (i === vi ? { ...v, ...patch } : v)),
    });

  const removeValidator = (vi: number) =>
    onUpdate({ validators: (prop.validators ?? []).filter((_, i) => i !== vi) });

  // Child property helpers (value array)
  const children = prop.value ?? [];
  const canHaveChildren = HAS_CHILDREN.includes(prop.type) && depth < 2;

  const addChild = () => onUpdate({ value: [...children, emptyProperty(dataTypes)] });

  const updateChild = (ci: number, patch: Partial<PropertyDef>) =>
    onUpdate({ value: children.map((c, i) => (i === ci ? { ...c, ...patch } : c)) });

  const removeChild = (ci: number) => onUpdate({ value: children.filter((_, i) => i !== ci) });

  const moveChild = (ci: number, dir: -1 | 1) => {
    const arr = [...children];
    const j = ci + dir;
    if (j < 0 || j >= arr.length) return;
    const tmp = arr[ci]!;
    arr[ci] = arr[j]!;
    arr[j] = tmp;
    onUpdate({ value: arr });
  };

  const displayName = prop.label || prop.name || `Property ${index + 1}`;
  const depthIndent = depth === 0 ? '' : depth === 1 ? 'ml-4' : 'ml-8';
  const bgClass = depth === 0 ? 'bg-muted/20' : depth === 1 ? 'bg-muted/10' : 'bg-background';

  return (
    <div className={cn('rounded-lg border border-border overflow-hidden', depthIndent, bgClass)}>
      {/* Header */}
      <div
        className="flex items-center gap-2 px-3 py-2.5 cursor-pointer hover:bg-muted/30 transition-colors select-none"
        onClick={() => setOpen((o) => !o)}
      >
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 text-muted-foreground shrink-0 transition-transform',
            open ? '' : '-rotate-90',
          )}
        />
        <span className="flex-1 text-sm font-medium text-foreground truncate">{displayName}</span>
        {!open && (
          <>
            {(!prop.name.trim() || !prop.label.trim()) && (
              <span className="text-xs text-destructive shrink-0">⚠ incomplete</span>
            )}
            <span className="text-xs text-muted-foreground font-mono shrink-0">
              {extractDataTypeKey(prop.dataType)}
            </span>
          </>
        )}
        {canHaveChildren && children.length > 0 && (
          <span className="text-xs text-primary shrink-0">{children.length} children</span>
        )}
        <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="p-1 text-destructive hover:text-destructive/80 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      {open && (
        <div className="px-3 pb-3 space-y-3 border-t border-border">
          {/* Name + Label */}
          <div className="grid grid-cols-2 gap-3 pt-3">
            <div className="space-y-1">
              <Label
                className={cn(
                  'text-xs',
                  nameTouched && !prop.name.trim() ? 'text-destructive' : '',
                )}
              >
                Name <span className="text-destructive">*</span>
              </Label>
              <Input
                value={prop.name}
                onChange={(e) => onUpdate({ name: e.target.value })}
                onBlur={() => setNameTouched(true)}
                placeholder="fieldName"
                className={cn(
                  'h-8 text-sm',
                  nameTouched && !prop.name.trim()
                    ? 'border-destructive focus-visible:ring-destructive'
                    : '',
                )}
              />
              {nameTouched && !prop.name.trim() && (
                <p className="text-xs text-destructive">Required</p>
              )}
            </div>
            <div className="space-y-1">
              <Label
                className={cn(
                  'text-xs',
                  labelTouched && !prop.label.trim() ? 'text-destructive' : '',
                )}
              >
                Label <span className="text-destructive">*</span>
              </Label>
              <Input
                value={prop.label}
                onChange={(e) => onUpdate({ label: e.target.value })}
                onBlur={() => setLabelTouched(true)}
                placeholder="Field Label"
                className={cn(
                  'h-8 text-sm',
                  labelTouched && !prop.label.trim()
                    ? 'border-destructive focus-visible:ring-destructive'
                    : '',
                )}
              />
              {labelTouched && !prop.label.trim() && (
                <p className="text-xs text-destructive">Required</p>
              )}
            </div>
          </div>

          {/* Type + DataType */}
          <div
            className={cn(
              'grid gap-3',
              HAS_CHILDREN.includes(prop.type) ? 'grid-cols-1' : 'grid-cols-2',
            )}
          >
            <div className="space-y-1">
              <Label className="text-xs">Property type</Label>
              <select
                value={prop.type}
                onChange={(e) => {
                  const newType = e.target.value as PropertyType;
                  const isContainer = HAS_CHILDREN.includes(newType);
                  onUpdate({
                    type: newType,
                    value: undefined,
                    // clear dataType when switching to a container type
                    ...(isContainer ? { dataType: undefined as unknown as DataType } : {}),
                  });
                }}
                className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm focus:outline-hidden focus:ring-2 focus:ring-ring"
              >
                {(depth >= 2
                  ? PROPERTY_TYPES.filter((t) => !HAS_CHILDREN.includes(t.key as PropertyType))
                  : PROPERTY_TYPES
                ).map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.value}
                  </option>
                ))}
              </select>
            </div>
            {!HAS_CHILDREN.includes(prop.type) && (
              <div className="space-y-1">
                <Label className="text-xs">Data type</Label>
                <select
                  value={extractDataTypeKey(prop.dataType)}
                  onChange={(e) => handleDataTypeChange(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm focus:outline-hidden focus:ring-2 focus:ring-ring"
                >
                  {dataTypes.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.value}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Validators */}
          {(prop.validators ?? []).length > 0 && (
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Validators</Label>
              {(prop.validators ?? []).map((v, vi) => (
                <ValidatorRow
                  key={vi}
                  validator={v}
                  validatorOptions={validatorOptions}
                  onChange={(patch) => updateValidator(vi, patch)}
                  onRemove={() => removeValidator(vi)}
                />
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={addValidator}
            disabled={loadingValidators || validatorOptions.length === 0}
            className="text-xs text-primary hover:underline flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus className="h-3 w-3" />
            {loadingValidators ? 'Loading...' : 'Add validator'}
          </button>

          {/* Attributes — every type except SIMPLE_PROPERTY */}
          {prop.type !== 'SIMPLE_PROPERTY' && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">Attributes (key → value)</Label>
                <button
                  type="button"
                  onClick={() =>
                    setAttrRows([...attrRows, { id: nextRowId(), key: '', value: '' }])
                  }
                  className="text-xs text-primary hover:underline flex items-center gap-1"
                >
                  <Plus className="h-3 w-3" />
                  Add
                </button>
              </div>
              {attrRows.map((row, ai) => (
                <AttributeEditor
                  key={row.id}
                  attrKey={row.key}
                  attrValue={row.value}
                  shape={shapeOfLegacyType(prop.type)}
                  attrs={prop.attributes ?? {}}
                  usedKeys={
                    new Set(
                      attrRows.filter((_, i) => i !== ai && attrRows[i]!.key).map((r) => r.key),
                    )
                  }
                  onKeyChange={(newKey) =>
                    commitAttrRows(attrRows.map((r, i) => (i === ai ? { ...r, key: newKey } : r)))
                  }
                  onValueChange={(newVal) =>
                    commitAttrRows(attrRows.map((r, i) => (i === ai ? { ...r, value: newVal } : r)))
                  }
                  onRemove={() => commitAttrRows(attrRows.filter((_, i) => i !== ai))}
                />
              ))}
            </div>
          )}

          {/* Children (up to depth 2) */}
          {canHaveChildren && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">
                  Child properties (value[]) {depth < 1 ? '— level 2' : '— level 3'}
                </Label>
              </div>
              <div className="space-y-2">
                {children.map((child, ci) => (
                  <PropertyRow
                    key={ci}
                    prop={child}
                    index={ci}
                    total={children.length}
                    depth={depth + 1}
                    dataTypes={dataTypes}
                    onUpdate={(patch) => updateChild(ci, patch)}
                    onRemove={() => removeChild(ci)}
                    onMove={(dir) => moveChild(ci, dir)}
                  />
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addChild}
                className="h-7 text-xs"
              >
                <Plus className="h-3 w-3 mr-1" />
                Add child property
              </Button>
            </div>
          )}

          {/* subProperties — single nested definition for COMPOSITE_PROPERTY only, depth < 2 */}
          {prop.type === 'COMPOSITE_PROPERTY' && depth < 2 && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">
                  Sub-properties (subProperties)
                </Label>
                {!prop.subProperties && (
                  <button
                    type="button"
                    onClick={() => onUpdate({ subProperties: emptyProperty(dataTypes) })}
                    className="text-xs text-primary hover:underline flex items-center gap-1"
                  >
                    <Plus className="h-3 w-3" />
                    Add
                  </button>
                )}
              </div>
              {prop.subProperties && (
                <PropertyRow
                  prop={prop.subProperties}
                  index={0}
                  total={1}
                  depth={depth + 1}
                  dataTypes={dataTypes}
                  onUpdate={(patch) =>
                    onUpdate({ subProperties: { ...prop.subProperties!, ...patch } })
                  }
                  onRemove={() => onUpdate({ subProperties: undefined })}
                  onMove={() => {}}
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
