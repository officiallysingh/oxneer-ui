'use client';

import {
  Checkbox,
  Label,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
} from '@oxneer/ui';

import { SegmentedControl } from '@/components/common/admin/SegmentedControl';
import {
  choiceModeOf,
  isSeveralAtOnce,
  type ChoiceMode,
  type Choices,
} from '@/lib/attributes/choices';
import { dataTypeOf, kindOf } from '@/lib/attributes/definition';
import { numberValueOf, textOf } from '@/lib/attributes/form-values';
import { joinMulti, splitMulti, type AttrOption } from '@/lib/attributes/values';

import { boxClassOf, isLocked, namingOf, type AttrControlProps } from './AttrFieldParts';

/** The value of the dropdown's entry that takes the choice away. No option can have it. */
const CLEAR = '__clear__';

const pillClass = (isSelected: boolean) =>
  cn(
    'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
    'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background',
    'disabled:cursor-not-allowed disabled:opacity-50',
    isSelected
      ? 'border-primary bg-primary/15 text-primary'
      : 'border-border bg-background text-foreground hover:border-primary/50 hover:bg-muted/40',
  );

/** A property with options: one of them is chosen, or several where the designer's own options allow it. */
export function AttrFieldChoice(props: AttrControlProps & { choices: Choices }) {
  const { definition, attrs, value, onChange, choices } = props;
  const mode = choiceModeOf(attrs['ui:component'], choices);
  const isNumber = kindOf(definition) !== 'TEXT';

  // Several chosen values are kept the way the designer's options always were: joined in one text.
  const selected = isSeveralAtOnce(mode) ? splitMulti(value) : [textOf(value)].filter(Boolean);

  function select(next: string[]) {
    if (isSeveralAtOnce(mode)) {
      onChange(next.length > 0 ? joinMulti(next) : undefined);
      return;
    }
    const picked = next[0];
    if (picked === undefined) onChange(undefined);
    else onChange(isNumber ? numberValueOf(dataTypeOf(definition), picked) : picked);
  }

  return (
    <ChoiceControl
      {...props}
      options={choices.options}
      mode={mode}
      selected={selected}
      onSelect={select}
      placeholder={attrs['html:placeholder'] ?? 'Select…'}
    />
  );
}

interface ChoiceControlProps extends AttrControlProps {
  options: readonly AttrOption[];
  mode: ChoiceMode;
  /** The values chosen: at most one, unless the mode takes several. */
  selected: readonly string[];
  onSelect: (selected: string[]) => void;
  placeholder: string;
}

/** Options in one of six looks. It knows nothing of data types: it takes and gives option values. */
export function ChoiceControl(props: ChoiceControlProps) {
  const { id, label, options, mode, selected, onSelect, placeholder, required, invalid } = props;
  const locked = isLocked(props);
  const one = selected[0] ?? '';
  const naming = namingOf(props);
  const groupNaming = { role: 'group', ...naming } as const;

  function toggle(value: string) {
    const isChosen = selected.includes(value);
    const chosen = isChosen ? selected.filter((each) => each !== value) : [...selected, value];
    // In the options' order, whatever order they were ticked in.
    onSelect(options.map((option) => option.value).filter((each) => chosen.includes(each)));
  }

  if (mode === 'checkbox-group') {
    return (
      <div className="flex flex-wrap gap-x-5 gap-y-2 pt-0.5" {...groupNaming}>
        {options.map((option, index) => (
          <div key={option.value} className="flex items-center gap-2">
            <Checkbox
              id={`${id}-${index}`}
              checked={selected.includes(option.value)}
              disabled={locked}
              onCheckedChange={() => toggle(option.value)}
            />
            <Label htmlFor={`${id}-${index}`} className="cursor-pointer text-sm font-normal">
              {option.label}
            </Label>
          </div>
        ))}
      </div>
    );
  }

  if (mode === 'multi-pills' || mode === 'option-pills') {
    const pick = (value: string) =>
      mode === 'multi-pills' ? toggle(value) : onSelect(one === value ? [] : [value]);
    return (
      <div className="flex flex-wrap gap-2 pt-0.5" {...groupNaming}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected.includes(option.value)}
            disabled={locked}
            onClick={() => pick(option.value)}
            className={pillClass(selected.includes(option.value))}
          >
            {option.label}
          </button>
        ))}
      </div>
    );
  }

  if (mode === 'segmented') {
    return (
      <SegmentedControl
        label={label}
        value={one || null}
        onChange={(value) => onSelect([value])}
        options={options.map((option) => ({ ...option, disabled: locked }))}
      />
    );
  }

  if (mode === 'radio') {
    return (
      <RadioGroup
        value={one}
        onValueChange={(value) => onSelect([value])}
        disabled={locked}
        className="flex flex-wrap gap-x-5 gap-y-2 pt-0.5"
        {...naming}
      >
        {options.map((option, index) => (
          <div key={option.value} className="flex items-center gap-2">
            <RadioGroupItem id={`${id}-${index}`} value={option.value} />
            <Label htmlFor={`${id}-${index}`} className="cursor-pointer text-sm font-normal">
              {option.label}
            </Label>
          </div>
        ))}
      </RadioGroup>
    );
  }

  return (
    <Select
      value={one}
      onValueChange={(value) => onSelect(value === CLEAR ? [] : [value])}
      disabled={locked}
    >
      <SelectTrigger
        id={id}
        className={cn(boxClassOf(props.attrs), invalid && 'border-destructive')}
        {...naming}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {!required && one && (
          <SelectItem value={CLEAR} className="text-muted-foreground">
            Clear selection
          </SelectItem>
        )}
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
