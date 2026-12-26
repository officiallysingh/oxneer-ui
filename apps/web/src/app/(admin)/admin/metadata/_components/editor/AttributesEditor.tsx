'use client';

import { Plus } from 'lucide-react';
import { Button } from '@oxneer/ui';

import type { PropertyShape } from '@/lib/attributes/definition';

import { useDefinitionEditor } from '../../_context';
import { removedAt, replacedAt } from '../../_lib/list-edits';
import { emptyAttribute, type AttributeDraft } from '../../_lib/property-draft';
import { AttributeEditor } from '../AttributeEditor';
import { EditorSection } from './EditorParts';

interface AttributesEditorProps {
  /** How the property holds its value: the keys offered are those that apply to it. */
  shape: PropertyShape;
  attributes: readonly AttributeDraft[];
  onChange: (attributes: AttributeDraft[]) => void;
}

/** How the field looks in a form and in a listing: the keys of the attribute protocol. */
export function AttributesEditor({ shape, attributes, onChange }: AttributesEditorProps) {
  const { disabled } = useDefinitionEditor();
  const valuesByName = Object.fromEntries(attributes.map(({ name, value }) => [name, value]));
  const change = (index: number, changed: Partial<AttributeDraft>) =>
    onChange(replacedAt(attributes, index, { ...attributes[index]!, ...changed }));

  return (
    <EditorSection title="Appearance">
      {attributes.map((attribute, index) => (
        <AttributeEditor
          key={attribute.key}
          attrKey={attribute.name}
          attrValue={attribute.value}
          shape={shape}
          attrs={valuesByName}
          usedKeys={
            new Set(attributes.filter((other) => other !== attribute).map((other) => other.name))
          }
          onKeyChange={(name) => change(index, { name })}
          onValueChange={(value) => change(index, { value })}
          onRemove={() => onChange(removedAt(attributes, index))}
        />
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => onChange([...attributes, emptyAttribute()])}
      >
        <Plus />
        Add attribute
      </Button>
    </EditorSection>
  );
}
