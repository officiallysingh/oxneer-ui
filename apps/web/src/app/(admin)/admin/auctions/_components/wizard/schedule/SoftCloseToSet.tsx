'use client';

import { Switch } from '@oxneer/ui';
import { useId } from 'react';

import { useScheduleScreen } from '../../../_context';
import { scheduleRowId } from '../../../_hooks/useScheduleForm';
import { latestCloseOf, softCloseOf, softCloseSummary } from '../../../_lib/wizard/schedule';
import { WizardRow, WizardSection } from '../ui/wizard-ui';
import { SoftCloseFields } from './SoftCloseFields';
import { TimeOnBothClocks } from './TimeOnBothClocks';

const SOFT_CLOSE_HINT = 'A late offer moves the end, so the last moments decide nothing alone.';

/** What the form's soft close comes to: its sentence, and the latest close where it has one. */
function SoftCloseOutcome() {
  const { values, zone } = useScheduleScreen();
  const softClose = softCloseOf(values);
  const latestClose = latestCloseOf(values, zone);
  if (!softClose) return null;

  return (
    <div className="space-y-1">
      <p className="text-[11px] leading-snug text-foreground">{softCloseSummary(softClose)}</p>
      {latestClose && (
        <TimeOnBothClocks
          lead="At the latest the auction closes"
          instant={latestClose}
          zone={zone}
        />
      )}
    </div>
  );
}

/**
 * The soft close before the first save: a part of the screen's one form, set together with the
 * schedule. Only an open auction takes one, and only once its offer rules are set.
 */
export function SoftCloseToSet() {
  const { form, values, change, softCloseOffer } = useScheduleScreen();
  const id = useId();
  const { errors } = form.formState;
  const isOffered = softCloseOffer === 'offered';
  const isOn = isOffered && values.softClose;

  return (
    <WizardSection title="Soft close" hint={SOFT_CLOSE_HINT}>
      <WizardRow
        id={scheduleRowId('softClose')}
        label="Soft close"
        description="Whether an offer near the end extends the auction."
      >
        <div className="space-y-3">
          <div className="flex items-start gap-2.5">
            <Switch
              id={`${id}-on`}
              checked={isOn}
              disabled={!isOffered}
              onCheckedChange={(softClose) => change({ softClose })}
              aria-label="Soft close"
            />
            <label htmlFor={`${id}-on`} className="text-xs leading-snug text-foreground">
              Extend the auction when an offer comes late
              {!isOffered && (
                <span className="block text-[11px] text-muted-foreground">
                  Choose the open mechanism in Offer rules first
                </span>
              )}
            </label>
          </div>
          {errors.softClose?.message && (
            <p role="alert" className="text-[11px] text-destructive">
              {errors.softClose.message}
            </p>
          )}
          {isOn && (
            <>
              <SoftCloseFields
                values={values}
                problems={{
                  softCloseReference: errors.softCloseReference?.message,
                  softCloseMinutes: errors.softCloseMinutes?.message,
                  softCloseLimit: errors.softCloseLimit?.message,
                }}
                onChange={change}
              />
              <SoftCloseOutcome />
            </>
          )}
        </div>
      </WizardRow>
    </WizardSection>
  );
}
