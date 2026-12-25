'use client';

import { Input } from '@oxneer/ui';
import { useId } from 'react';

import { minimumToDescribe, type MinimumFieldValues } from '../../../_lib/wizard/participation';
import { LengthFields } from '../ui/LengthFields';
import { PolicyDescription } from '../ui/LiveDescription';
import { Field } from '../ui/wizard-ui';

const CHECK = 'Check also before the start';

/**
 * What a minimum is made of: how many participants at least, and when they are counted. Under
 * the fields the platform says what they come to.
 */
export function MinimumParticipantsFields({
  values,
  problems = {},
  onChange,
}: {
  values: MinimumFieldValues;
  problems?: Partial<Record<keyof MinimumFieldValues, string>>;
  onChange: (change: Partial<MinimumFieldValues>) => void;
}) {
  const id = useId();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        <Field label="At least" htmlFor={`${id}-count`} error={problems.minimumCount}>
          <div className="flex items-center gap-1.5">
            <Input
              id={`${id}-count`}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={values.minimumCount}
              onChange={(event) => onChange({ minimumCount: event.target.value })}
              className="h-9 w-20 px-2 tabular-nums"
            />
            <span className="text-xs text-muted-foreground">participants</span>
          </div>
        </Field>
        <Field
          label={CHECK}
          hint="Empty: only at the start. Otherwise at least 5 minutes."
          error={problems.minimumCheck}
        >
          <LengthFields
            name={CHECK}
            length={values.minimumCheck}
            onChange={(minimumCheck) => onChange({ minimumCheck })}
          />
        </Field>
      </div>
      <PolicyDescription policy={minimumToDescribe(values)} />
    </div>
  );
}
