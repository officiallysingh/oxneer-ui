'use client';

import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { FormField } from '@/components/common/admin/FormField';

import { fieldIdOf, useDefinitionEditor, useErrorAt } from '../../_context';
import { removedAt, replacedAt } from '../../_lib/list-edits';
import { emptyOption, type OptionDraft } from '../../_lib/property-draft';
import { EditorError, IconAction } from './EditorParts';

interface OptionsEditorProps {
  /** Where the options are held: `properties.0.validators.1.options`. */
  path: string;
  options: readonly OptionDraft[];
  onChange: (options: OptionDraft[]) => void;
}

/** The values a person chooses from: what is saved, and what is shown for it. */
export function OptionsEditor({ path, options, onChange }: OptionsEditorProps) {
  const { disabled } = useDefinitionEditor();
  const problem = useErrorAt(path);

  return (
    <div className="space-y-2.5">
      {options.map((option, index) => (
        <OptionRow
          key={option.key}
          path={`${path}.${index}`}
          option={option}
          position={index + 1}
          onChange={(changed) => onChange(replacedAt(options, index, changed))}
          onRemove={() => onChange(removedAt(options, index))}
        />
      ))}
      <EditorError message={problem} />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => onChange([...options, emptyOption()])}
      >
        <Plus />
        Add option
      </Button>
    </div>
  );
}

interface OptionRowProps {
  path: string;
  option: OptionDraft;
  position: number;
  onChange: (option: OptionDraft) => void;
  onRemove: () => void;
}

function OptionRow({ path, option, position, onChange, onRemove }: OptionRowProps) {
  const { disabled } = useDefinitionEditor();
  const valueProblem = useErrorAt(`${path}.value`);
  const labelProblem = useErrorAt(`${path}.label`);

  return (
    <div className="flex items-start gap-2">
      <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
        <FormField
          id={fieldIdOf(`${path}.value`)}
          label={`Option ${position}: value saved`}
          value={option.value}
          onChange={(value) => onChange({ ...option, value })}
          error={valueProblem}
          disabled={disabled}
          placeholder="oled"
          autoComplete="off"
          inputClassName="font-mono"
        />
        <FormField
          id={fieldIdOf(`${path}.label`)}
          label="Shown as"
          value={option.label}
          onChange={(label) => onChange({ ...option, label })}
          error={labelProblem}
          disabled={disabled}
          placeholder="OLED"
          autoComplete="off"
        />
      </div>
      {/* Level with the inputs, which stand under their labels. */}
      <div className="pt-[26px]">
        <IconAction
          icon={Trash2}
          tip="Remove option"
          label={`Remove option ${position}`}
          tone="danger"
          disabled={disabled}
          onClick={onRemove}
        />
      </div>
    </div>
  );
}
