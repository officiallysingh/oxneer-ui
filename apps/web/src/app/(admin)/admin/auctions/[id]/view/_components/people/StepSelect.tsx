'use client';

import type { Step } from '@oxneer/api';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@oxneer/ui';

/** Radix has no item without a value: this one stands for "no step chosen". */
const ANY_STEP = 'any';

interface StepSelectProps {
  steps: readonly Step[];
  value: string | null;
  onChange: (stepId: string | null) => void;
  className?: string;
}

/** Narrows the chosen step states to one step of the auction. */
export function StepSelect({ steps, value, onChange, className }: StepSelectProps) {
  return (
    <Select
      value={value ?? ANY_STEP}
      onValueChange={(chosen) => onChange(chosen === ANY_STEP ? null : chosen)}
    >
      <SelectTrigger aria-label="The step the states are of" className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY_STEP}>On any step</SelectItem>
        {steps.map(
          (step) =>
            step.id && (
              <SelectItem key={step.id} value={step.id}>
                On “{step.name}”
              </SelectItem>
            ),
        )}
      </SelectContent>
    </Select>
  );
}
