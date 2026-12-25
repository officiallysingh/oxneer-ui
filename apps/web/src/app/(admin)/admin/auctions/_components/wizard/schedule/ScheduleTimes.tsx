'use client';

import { DateTimePicker } from '@oxneer/ui';
import { useId, useState } from 'react';

import { SegmentedControl } from '@/components/common/admin/SegmentedControl';

import { useScheduleScreen } from '../../../_context';
import { scheduleRowId } from '../../../_hooks/useScheduleForm';
import { durationOf, secondsOf } from '../../../_lib/wizard/rule-words';
import { closeOf, withEndMode } from '../../../_lib/wizard/schedule';
import { dateToZonedInput, zonedInputToDate } from '../../../_lib/wizard/zonedTime';
import { DurationFields, Field, WizardRow, WizardSection } from '../ui/wizard-ui';
import { TimeOnBothClocks } from './TimeOnBothClocks';

const END_MODE_OPTIONS = [
  { value: 'DURATION', label: 'Runs for' },
  { value: 'TIME_RANGE', label: 'Ends at' },
] as const;

// Long enough for an auction of several weeks.
const MOST_HOURS = 999;

/** How long offers are taken, in hours and minutes. */
function DurationField({
  duration,
  problem,
  onChange,
}: {
  duration: string;
  problem?: string;
  onChange: (duration: string) => void;
}) {
  const minutes = Math.floor(secondsOf(duration) / 60);
  const hours = String(Math.floor(minutes / 60));
  const rest = String(minutes % 60);
  return (
    <Field label="Duration" error={problem}>
      <DurationFields
        hours={hours}
        minutes={rest}
        maxHours={MOST_HOURS}
        onHours={(value) => onChange(durationOf(value, rest))}
        onMinutes={(value) => onChange(durationOf(hours, value))}
      />
    </Field>
  );
}

/** When the auction starts and how it ends. Every time is on the auction's own clock. */
export function ScheduleTimes() {
  const { form, values, change, zone, isSet } = useScheduleScreen();
  const id = useId();
  // Earlier days cannot be picked. The moment the screen opened is near enough: the save checks.
  const [openedAt] = useState(() => new Date());
  const { errors } = form.formState;
  const start = zonedInputToDate(values.startTime, zone);
  const close = closeOf(values, zone);

  return (
    <WizardSection title="When it runs" hint={`Times are on the auction’s clock: ${zone}.`}>
      <WizardRow
        id={scheduleRowId('start')}
        // The row's own name is the field's label: a second "Start" above the field says nothing more.
        label={<label htmlFor={`${id}-start`}>Start</label>}
        description="Offers are taken from this moment."
      >
        <div className="space-y-1.5">
          <DateTimePicker
            id={`${id}-start`}
            value={values.startTime}
            min={dateToZonedInput(openedAt, zone)}
            onChange={(startTime) => change({ startTime })}
            className="max-w-xs"
          />
          {errors.startTime?.message && (
            <p role="alert" className="text-[11px] text-destructive">
              {errors.startTime.message}
            </p>
          )}
          {start && <TimeOnBothClocks instant={start} zone={zone} />}
        </div>
      </WizardRow>

      <WizardRow
        id={scheduleRowId('end')}
        label="End"
        description={
          isSet
            ? 'An end after a set time moves with the start; an end at a set time stays.'
            : 'After a set time, or at a set time.'
        }
      >
        <div className="space-y-3">
          <SegmentedControl
            label="End mode"
            options={END_MODE_OPTIONS}
            value={values.endMode}
            onChange={(endMode) => change(withEndMode(values, endMode, zone))}
          />
          {values.endMode === 'DURATION' ? (
            <DurationField
              duration={values.duration}
              problem={errors.duration?.message}
              onChange={(duration) => change({ duration })}
            />
          ) : (
            <Field label="End time" htmlFor={`${id}-end`} error={errors.endTime?.message}>
              <DateTimePicker
                id={`${id}-end`}
                value={values.endTime}
                min={values.startTime || dateToZonedInput(openedAt, zone)}
                onChange={(endTime) => change({ endTime })}
                className="max-w-xs"
              />
            </Field>
          )}
          {close && <TimeOnBothClocks lead="Closes" instant={close} zone={zone} />}
        </div>
      </WizardRow>
    </WizardSection>
  );
}
