'use client';

import { durationOf, secondsOf } from '../../../_lib/wizard/rule-words';
import { DurationFields } from './wizard-ui';

// Long enough for an auction of several weeks, and for a deadline days before its start.
const MOST_HOURS = 999;

/**
 * A length of time in hours and minutes, held as the backend takes it ("PT1H30M"). The two
 * fields are a group named after what the length is, so that several on one screen stay apart.
 */
export function LengthFields({
  name,
  length,
  onChange,
}: {
  name: string;
  /** An ISO-8601 time; anything else, also nothing, is shown as no time. */
  length: string;
  onChange: (length: string) => void;
}) {
  const minutes = Math.floor(secondsOf(length) / 60);
  const hours = String(Math.floor(minutes / 60));
  const rest = String(minutes % 60);

  return (
    <div role="group" aria-label={name}>
      <DurationFields
        hours={hours}
        minutes={rest}
        maxHours={MOST_HOURS}
        onHours={(value) => onChange(durationOf(value, rest))}
        onMinutes={(value) => onChange(durationOf(hours, value))}
      />
    </div>
  );
}
