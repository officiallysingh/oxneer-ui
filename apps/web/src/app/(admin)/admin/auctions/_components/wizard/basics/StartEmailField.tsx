'use client';

import { START_EMAIL_MIN_MINUTES } from '../../../_lib/wizard/basics';
import type { BasicsState, StartEmail } from '../../../_lib/wizard/types';
import { cn } from '@oxneer/ui';

import { Field, inputClass, selectClass } from '../ui/wizard-ui';

/** Whom the email goes to depends on when it goes out (the backend's description of the field). */
const WHO_GETS_IT: Record<StartEmail, string> = {
  OFF: 'Nobody gets an email about the start.',
  AT_START: 'Sent at the start, to the participants who may make offers.',
  BEFORE: `Sent that long before the start, to every participant who joined. At least ${START_EMAIL_MIN_MINUTES} minutes.`,
};

/** When the "auction starts" email goes out: never, at the start, or minutes before it. */
export function StartEmailField({
  form,
  onChange,
  error,
}: {
  form: Pick<BasicsState, 'startEmail' | 'startEmailMinutes'>;
  onChange: (patch: Partial<BasicsState>) => void;
  error?: string;
}) {
  return (
    <Field
      label="“Auction starts” email"
      htmlFor="startEmail"
      className="mt-3"
      error={error}
      hint={WHO_GETS_IT[form.startEmail]}
    >
      <div className="flex flex-wrap items-center gap-2">
        <select
          id="startEmail"
          value={form.startEmail}
          onChange={(event) => onChange({ startEmail: event.target.value as StartEmail })}
          className={cn(selectClass, 'max-w-56')}
        >
          <option value="OFF">Off</option>
          <option value="AT_START">At the start</option>
          <option value="BEFORE">Before the start</option>
        </select>
        {form.startEmail === 'BEFORE' && (
          <>
            <input
              id="startEmailMinutes"
              type="number"
              inputMode="numeric"
              min={START_EMAIL_MIN_MINUTES}
              step={1}
              value={form.startEmailMinutes}
              aria-label="Minutes before the start"
              aria-invalid={Boolean(error)}
              onChange={(event) => onChange({ startEmailMinutes: event.target.value })}
              className={cn(inputClass, 'w-24 tabular-nums')}
            />
            <span className="text-xs text-muted-foreground">minutes before</span>
          </>
        )}
      </div>
    </Field>
  );
}
