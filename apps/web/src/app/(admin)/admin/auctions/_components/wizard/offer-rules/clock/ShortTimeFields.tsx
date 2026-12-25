'use client';

import { Input } from '@oxneer/ui';

import { secondsOf, shortTimeOf } from '../../../../_lib/wizard/rule-words';

/**
 * A short time in minutes and seconds, as a clock's tick and a response time are. It is held as
 * the backend takes it ("PT1M30S").
 */
export function ShortTimeFields({
  label,
  value,
  onChange,
}: {
  /** What the time is, for the names of its two fields: "Every", "Response time". */
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const total = secondsOf(value);
  const minutes = String(Math.floor(total / 60));
  const seconds = String(total % 60);

  return (
    <div className="flex items-center gap-1.5">
      <Input
        type="number"
        inputMode="numeric"
        min={0}
        max={999}
        value={minutes}
        onChange={(event) => onChange(shortTimeOf(event.target.value, seconds))}
        aria-label={`${label}, minutes`}
        className="h-9 w-16 px-2 tabular-nums"
      />
      <span className="text-xs text-muted-foreground">min</span>
      <Input
        type="number"
        inputMode="numeric"
        min={0}
        max={59}
        value={seconds}
        onChange={(event) => onChange(shortTimeOf(minutes, event.target.value))}
        aria-label={`${label}, seconds`}
        className="h-9 w-16 px-2 tabular-nums"
      />
      <span className="text-xs text-muted-foreground">s</span>
    </div>
  );
}
