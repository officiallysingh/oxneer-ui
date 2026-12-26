'use client';

import { useId, useState } from 'react';
import { Label, Textarea } from '@oxneer/ui';

import { REASON_MAX, reasonProblemOf } from '../_lib/end-auction';
import { FieldNote } from './FieldNote';

interface ReasonFieldProps {
  value: string;
  onChange: (typed: string) => void;
  /** What the backend refused the reason with at the last try. */
  refused?: string | null;
  /** Who reads the reason, and how long it may be: shown while nothing is wrong. */
  hint: string;
  placeholder: string;
  disabled?: boolean;
}

/**
 * The reason a dialog asks for before it cancels or revokes: the people concerned are emailed
 * it. It is judged once the person left the field, not at the first letter.
 */
export function ReasonField({
  value,
  onChange,
  refused = null,
  hint,
  placeholder,
  disabled = false,
}: ReasonFieldProps) {
  const id = useId();
  const [isJudged, setIsJudged] = useState(false);
  const ownProblem = isJudged ? reasonProblemOf(value) : null;
  const problem = ownProblem ?? refused;

  return (
    <div data-slot="reason-field" className="space-y-1.5">
      <Label htmlFor={id}>Reason</Label>
      <Textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => setIsJudged(value !== '')}
        disabled={disabled}
        maxLength={REASON_MAX}
        rows={3}
        aria-invalid={problem ? true : undefined}
        aria-describedby={`${id}-hint`}
        placeholder={placeholder}
      />
      <FieldNote id={`${id}-hint`} problem={problem} hint={hint} />
    </div>
  );
}
