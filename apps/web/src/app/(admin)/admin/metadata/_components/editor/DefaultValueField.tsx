'use client';

import { useMemo } from 'react';

import { AttrForm } from '@/components/common/attributes/AttrForm';
import { KIND_OF_DATA_TYPE, type PropertyKind } from '@/lib/attributes/definition';

import { useDefinitionEditor } from '../../_context';
import { definitionsOf, type PropertyDraft } from '../../_lib/property-draft';
import { REQUIRING_RULES } from '../../_lib/rule-labels';
import { EditorSection } from './EditorParts';

/** The kinds of value a new record can start with. A file, a place, a group and a list start empty. */
const KINDS_WITH_DEFAULT: readonly PropertyKind[] = [
  'TEXT',
  'WHOLE_NUMBER',
  'DECIMAL',
  'YES_NO',
  'CALENDAR',
  'TIME_SPAN',
];

export function takesDefaultValue(draft: PropertyDraft): boolean {
  return KINDS_WITH_DEFAULT.includes(KIND_OF_DATA_TYPE[draft.dataType]);
}

const HELD_AS = 'defaultValue';

interface DefaultValueFieldProps {
  draft: PropertyDraft;
  onChange: (defaultValue: unknown) => void;
}

/**
 * What a new record starts with. It is typed into the field itself, as a form will show it, so
 * a choice is picked from its options and a date from its calendar. The backend keeps the value
 * as given and never checks it.
 */
export function DefaultValueField({ draft, onChange }: DefaultValueFieldProps) {
  const { disabled } = useDefinitionEditor();
  const definitions = useMemo(
    () =>
      definitionsOf([
        {
          ...draft,
          name: HELD_AS,
          label: 'Starts with',
          defaultValue: null,
          // A default may be left empty, whatever the field itself requires.
          validators: draft.validators.filter((rule) => !REQUIRING_RULES.includes(rule.type)),
        },
      ]),
    [draft],
  );
  const hasDefault = draft.defaultValue !== null && draft.defaultValue !== '';

  return (
    <EditorSection title="Default value">
      <AttrForm
        definitions={definitions}
        values={hasDefault ? { [HELD_AS]: draft.defaultValue } : {}}
        onChange={(values) => onChange(values[HELD_AS] ?? null)}
        disabled={disabled}
      />
    </EditorSection>
  );
}
