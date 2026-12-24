'use client';

import { Checkbox, Switch } from '@oxneer/ui';

import { yesNoOf } from '@/lib/attributes/form-values';
import type { AttrOption } from '@/lib/attributes/values';

import { ChoiceControl } from './AttrFieldChoice';
import { isLocked, namingOf, type AttrControlProps } from './AttrFieldParts';

const YES_OR_NO: readonly AttrOption[] = [
  { label: 'Yes', value: 'true' },
  { label: 'No', value: 'false' },
];

/** A yes/no value: a switch or a tick where the designer asks for one, else "Yes" and "No" to choose from. */
export function AttrFieldYesNo(props: AttrControlProps) {
  const { attrs, value, onChange, id } = props;
  const component = attrs['ui:component'];
  const answer = yesNoOf(value);

  if (component === 'toggle' || component === 'checkbox') {
    const Tick = component === 'toggle' ? Switch : Checkbox;
    return (
      <div className="flex items-center gap-2 pt-0.5">
        <Tick
          id={id}
          checked={answer === true}
          disabled={isLocked(props)}
          onCheckedChange={(checked) => onChange(checked === true)}
          {...namingOf(props)}
        />
        <span className="text-sm text-muted-foreground">{answer ? 'Yes' : 'No'}</span>
      </div>
    );
  }

  return (
    <ChoiceControl
      {...props}
      options={YES_OR_NO}
      mode={component === 'segmented' ? 'segmented' : 'radio'}
      selected={answer === undefined ? [] : [String(answer)]}
      onSelect={([picked]) => onChange(picked === undefined ? undefined : picked === 'true')}
      placeholder=""
    />
  );
}
