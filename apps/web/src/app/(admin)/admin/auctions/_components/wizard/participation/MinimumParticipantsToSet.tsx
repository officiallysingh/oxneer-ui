'use client';

import { Switch } from '@oxneer/ui';
import { useId } from 'react';

import { useParticipationScreen } from '../../../_context';
import { participationRowId } from '../../../_hooks/useParticipationForm';
import { minimumProblemsOf, minimumSummary } from '../../../_lib/wizard/participation';
import { WizardRow, WizardSection } from '../ui/wizard-ui';
import { MinimumParticipantsFields } from './MinimumParticipantsFields';

export const MINIMUM_HINT = 'If fewer have qualified at a check, the platform cancels the auction.';

/** The minimum before the first save: a part of the screen's one form. */
export function MinimumParticipantsToSet() {
  const { form, values, change } = useParticipationScreen();
  const id = useId();
  const { errors } = form.formState;
  const isFilledIn = Object.keys(minimumProblemsOf(values)).length === 0;

  return (
    <WizardSection title="Minimum participants" hint={MINIMUM_HINT}>
      <WizardRow
        id={participationRowId('minimum')}
        label="Minimum participants"
        description="How many must have qualified for the auction to start."
      >
        <div className="space-y-3">
          <div className="flex items-start gap-2.5">
            <Switch
              id={`${id}-on`}
              checked={values.minimum}
              onCheckedChange={(minimum) => change({ minimum })}
              aria-label="Minimum participants"
            />
            <label htmlFor={`${id}-on`} className="text-xs leading-snug text-foreground">
              Require a minimum number of participants
            </label>
          </div>
          {values.minimum && (
            <>
              <MinimumParticipantsFields
                values={values}
                problems={{
                  minimumCount: errors.minimumCount?.message,
                  minimumCheck: errors.minimumCheck?.message,
                }}
                onChange={change}
              />
              {isFilledIn && (
                <p className="text-[11px] leading-snug text-foreground">
                  {minimumSummary({
                    count: Number(values.minimumCount),
                    check: values.minimumCheck,
                  })}
                </p>
              )}
            </>
          )}
        </div>
      </WizardRow>
    </WizardSection>
  );
}
