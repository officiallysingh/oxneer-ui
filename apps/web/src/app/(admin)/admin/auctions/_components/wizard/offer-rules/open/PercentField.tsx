'use client';

import { Input } from '@oxneer/ui';

/** A percentage: a number with its sign behind it. */
export function PercentField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative">
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        step="0.5"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 pr-7 tabular-nums"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs text-muted-foreground"
      >
        %
      </span>
    </div>
  );
}
