'use client';

import { Switch } from '@oxneer/ui';
import { useId } from 'react';

import { useAwardScreen } from '../../../_context';
import { awardRowId } from '../../../_hooks/useAwardForm';
import {
  NO_CONFIRMATION,
  confirmWithinProblemOf,
  confirmationSummary,
} from '../../../_lib/wizard/award';
import { WizardRow } from '../ui/wizard-ui';
import { AwardConfirmationFields } from './AwardConfirmationFields';

/** The confirmation before the first save: a part of the screen's one form. */
function AwardConfirmationToSet() {
  const { form, values, change } = useAwardScreen();
  const id = useId();
  const { errors } = form.formState;
  const isFilledIn = confirmWithinProblemOf(values.confirmWithin) === null;

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2.5">
        <Switch
          id={`${id}-on`}
          checked={values.confirmation}
          onCheckedChange={(confirmation) => change({ confirmation })}
          aria-label="Award confirmation"
        />
        <label htmlFor={`${id}-on`} className="text-xs leading-snug text-foreground">
          I confirm the award before the winner is awarded
        </label>
      </div>
      {values.confirmation ? (
        <>
          <AwardConfirmationFields
            values={values}
            problems={{
              confirmWithin: errors.confirmWithin?.message,
              onLapse: errors.onLapse?.message,
            }}
            onChange={change}
          />
          {isFilledIn && (
            <p className="text-[11px] leading-snug text-foreground">
              {confirmationSummary(values)}
            </p>
          )}
        </>
      ) : (
        <p className="text-[11px] leading-snug text-muted-foreground">{NO_CONFIRMATION}</p>
      )}
    </div>
  );
}

/** The confirmation as the auction has it saved. */
function SavedAwardConfirmation() {
  const { savedConfirmation } = useAwardScreen();

  return (
    <p className="text-xs leading-snug text-foreground">
      {savedConfirmation ? confirmationSummary(savedConfirmation) : NO_CONFIRMATION}
    </p>
  );
}

/** Whether the auctioneer confirms the award, by when, and what a lapse does. Optional. */
export function AwardConfirmation({ asSaved }: { asSaved: boolean }) {
  return (
    <WizardRow
      id={awardRowId('confirmation')}
      label="Award confirmation"
      description="Whether you look at the result before the winner is awarded."
    >
      {asSaved ? <SavedAwardConfirmation /> : <AwardConfirmationToSet />}
    </WizardRow>
  );
}
