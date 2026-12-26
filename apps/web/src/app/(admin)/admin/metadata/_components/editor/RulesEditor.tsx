'use client';

import type { DataTypeName, Named, PropertyRuleName } from '@oxneer/api';
import { Plus, Trash2 } from 'lucide-react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { FormField } from '@/components/common/admin/FormField';

import { fieldIdOf, useDefinitionEditor, useErrorAt } from '../../_context';
import { modelQueries } from '../../_hooks/modelQueries';
import { removedAt, replacedAt } from '../../_lib/list-edits';
import { carriedBy, ruleOfType, type RuleDraft } from '../../_lib/property-draft';
import { boundLabels, ruleLabel } from '../../_lib/rule-labels';
import { EditorSection, IconAction, ReadProblem } from './EditorParts';
import { OptionsEditor } from './OptionsEditor';

interface RulesEditorProps {
  /** Where the rules are held: `properties.0.validators`. */
  path: string;
  /** The data type the rules are of: it decides which rules there are. */
  dataType: DataTypeName;
  /** Whose rules these are, for the heading: "Rules" of a field, "Rules of each entry" of a list. */
  title: string;
  rules: readonly RuleDraft[];
  onChange: (rules: RuleDraft[]) => void;
}

/** The rules a value must meet. The backend says which rules a data type takes. */
export function RulesEditor({ path, dataType, title, rules, onChange }: RulesEditorProps) {
  const { disabled } = useDefinitionEditor();
  const read = useQuery(modelQueries.rulesOf(dataType));
  const offered = read.data ?? [];
  const addable = offered.filter((rule) => !rules.some((held) => held.type === rule.name));

  return (
    <EditorSection title={title}>
      {rules.map((rule, index) => (
        <RuleRow
          key={rule.key}
          path={`${path}.${index}`}
          rule={rule}
          dataType={dataType}
          onChange={(changed) => onChange(replacedAt(rules, index, changed))}
          onRemove={() => onChange(removedAt(rules, index))}
        />
      ))}
      {read.isError && (
        <ReadProblem
          message="The rules of this type could not be read."
          onRetry={() => void read.refetch()}
          isReading={read.isFetching}
        />
      )}
      <AddRuleMenu
        rules={addable}
        dataType={dataType}
        disabled={disabled}
        onAdd={(type) => onChange([...rules, ruleOfType(type)])}
      />
    </EditorSection>
  );
}

interface AddRuleMenuProps {
  rules: readonly Named<PropertyRuleName>[];
  dataType: DataTypeName;
  disabled: boolean;
  onAdd: (type: PropertyRuleName) => void;
}

function AddRuleMenu({ rules, dataType, disabled, onAdd }: AddRuleMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" disabled={disabled || rules.length === 0}>
          <Plus />
          Add rule
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {rules.map((rule) => (
          <DropdownMenuItem key={rule.name} onSelect={() => onAdd(rule.name)}>
            {ruleLabel(rule.name, dataType)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface RuleRowProps {
  path: string;
  rule: RuleDraft;
  dataType: DataTypeName;
  onChange: (rule: RuleDraft) => void;
  onRemove: () => void;
}

function RuleRow({ path, rule, dataType, onChange, onRemove }: RuleRowProps) {
  const { disabled } = useDefinitionEditor();
  const minProblem = useErrorAt(`${path}.min`);
  const maxProblem = useErrorAt(`${path}.max`);
  const patternProblem = useErrorAt(`${path}.regex`);
  const messageProblem = useErrorAt(`${path}.message`);
  const carries = carriedBy(rule.type);
  const label = ruleLabel(rule.type, dataType);
  const bounds = boundLabels(rule.type, dataType);

  return (
    <div className="space-y-3 rounded-md border border-border bg-background p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <IconAction
          icon={Trash2}
          tip="Remove rule"
          label={`Remove the rule “${label}”`}
          tone="danger"
          disabled={disabled}
          onClick={onRemove}
        />
      </div>

      {(carries.includes('min') || carries.includes('max')) && (
        <div className="grid grid-cols-2 gap-3">
          {carries.includes('min') && (
            <FormField
              id={fieldIdOf(`${path}.min`)}
              label={bounds.min}
              value={rule.min}
              onChange={(min) => onChange({ ...rule, min })}
              error={minProblem}
              disabled={disabled}
              inputMode="decimal"
              autoComplete="off"
            />
          )}
          {carries.includes('max') && (
            <FormField
              id={fieldIdOf(`${path}.max`)}
              label={bounds.max}
              value={rule.max}
              onChange={(max) => onChange({ ...rule, max })}
              error={maxProblem}
              disabled={disabled}
              inputMode="decimal"
              autoComplete="off"
            />
          )}
        </div>
      )}

      {carries.includes('regex') && (
        <FormField
          id={fieldIdOf(`${path}.regex`)}
          label="Pattern"
          value={rule.regex}
          onChange={(regex) => onChange({ ...rule, regex })}
          error={patternProblem}
          disabled={disabled}
          placeholder="^[A-Z]{4}[0-9]{6}$"
          autoComplete="off"
          inputClassName="font-mono"
          hint="A regular expression the whole text must match."
        />
      )}

      {carries.includes('options') && (
        <OptionsEditor
          path={`${path}.options`}
          options={rule.options}
          onChange={(options) => onChange({ ...rule, options })}
        />
      )}

      <FormField
        id={fieldIdOf(`${path}.message`)}
        label="What a refusal says"
        optional
        value={rule.message}
        onChange={(message) => onChange({ ...rule, message })}
        error={messageProblem}
        disabled={disabled}
        autoComplete="off"
        hint="Empty for the platform’s own sentence. ${label}, ${path} and ${value} are filled in."
      />
    </div>
  );
}
