'use client';

import { Input } from '@oxneer/ui';
import { useId } from 'react';

import {
  softCloseToDescribe,
  type ScheduleValues,
  type SoftCloseFieldValues,
} from '../../../_lib/wizard/schedule';
import { PolicyDescription } from '../ui/LiveDescription';
import { ChoiceCardGroup, Field, type ChoiceCardOption } from '../ui/wizard-ui';

const REFERENCE_OPTIONS: ChoiceCardOption<ScheduleValues['softCloseReference']>[] = [
  {
    value: 'FROM_AUCTION_END_TIME',
    title: 'From the auction’s end time',
    description: 'Each late offer adds the time to the end as it then stands.',
  },
  {
    value: 'FROM_LATEST_OFFER_TIME',
    title: 'From the latest offer’s time',
    description: 'The auction ends this long after the latest late offer.',
  },
];

/**
 * What a soft close is made of: from where it extends, by how long, and how many times at most.
 * Under the fields the platform says what they come to.
 */
export function SoftCloseFields({
  values,
  problems = {},
  onChange,
}: {
  values: SoftCloseFieldValues;
  problems?: Partial<Record<keyof SoftCloseFieldValues, string>>;
  onChange: (change: Partial<SoftCloseFieldValues>) => void;
}) {
  const id = useId();

  return (
    <div className="space-y-3">
      <Field label="Extends" error={problems.softCloseReference}>
        <ChoiceCardGroup
          label="Extends"
          columns={2}
          options={REFERENCE_OPTIONS}
          value={values.softCloseReference}
          onChange={(softCloseReference) => onChange({ softCloseReference })}
        />
      </Field>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        <Field
          label="By"
          htmlFor={`${id}-minutes`}
          hint="At least 1 minute."
          error={problems.softCloseMinutes}
        >
          <div className="flex items-center gap-1.5">
            <Input
              id={`${id}-minutes`}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={values.softCloseMinutes}
              onChange={(event) => onChange({ softCloseMinutes: event.target.value })}
              className="h-9 w-20 px-2 tabular-nums"
            />
            <span className="text-xs text-muted-foreground">minutes</span>
          </div>
        </Field>
        <Field
          label="At most"
          htmlFor={`${id}-limit`}
          hint="Empty: no limit."
          error={problems.softCloseLimit}
        >
          <div className="flex items-center gap-1.5">
            <Input
              id={`${id}-limit`}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              placeholder="No limit"
              value={values.softCloseLimit}
              onChange={(event) => onChange({ softCloseLimit: event.target.value })}
              className="h-9 w-24 px-2 tabular-nums"
            />
            <span className="text-xs text-muted-foreground">times</span>
          </div>
        </Field>
      </div>
      <PolicyDescription policy={softCloseToDescribe(values)} />
    </div>
  );
}
