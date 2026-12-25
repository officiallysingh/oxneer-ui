'use client';

import { useId } from 'react';
import { Input, Switch } from '@oxneer/ui';

import {
  betterOfferOf,
  canReplace,
  sealedOffersToDescribe,
  type SealedOfferValues,
} from '../../../../_lib/wizard/sealed';
import { PolicyDescription } from '../../ui/LiveDescription';
import { Field } from '../../ui/wizard-ui';

/**
 * The two values of a sealed offer policy: how many times an offer may be replaced, and whether a
 * replacement must be better than the participant's own last offer. Under them the platform says
 * what they come to.
 */
export function SealedOfferFields({
  values,
  direction,
  onChange,
}: {
  values: SealedOfferValues;
  /** Whether the auction sells or buys: it says what a better offer is. */
  direction: 'FORWARD' | 'REVERSE';
  onChange: (change: Partial<SealedOfferValues>) => void;
}) {
  const id = useId();
  const replaceable = canReplace(values);

  return (
    <div className="space-y-3">
      <div className="grid gap-x-6 gap-y-3 sm:grid-cols-[auto_1fr]">
        <Field
          label="Replacements allowed"
          htmlFor={`${id}-revisions`}
          hint="0: the first offer is final."
        >
          <Input
            id={`${id}-revisions`}
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={values.revisions}
            onChange={(event) => onChange({ revisions: event.target.value })}
            className="h-9 w-24 px-2 tabular-nums"
          />
        </Field>
        <div className="flex items-start gap-2.5 sm:pt-5">
          <Switch
            id={`${id}-improving`}
            checked={replaceable && values.improvingOnly}
            disabled={!replaceable}
            onCheckedChange={(improvingOnly) => onChange({ improvingOnly })}
            aria-label="Improving only"
          />
          <label htmlFor={`${id}-improving`} className="text-xs leading-snug text-foreground">
            Improving only
            <span className="block text-[11px] text-muted-foreground">
              A replacement must be better than the participant’s own last offer:{' '}
              {betterOfferOf(direction)} in this {direction === 'REVERSE' ? 'reverse' : 'forward'}{' '}
              auction.
            </span>
          </label>
        </div>
      </div>
      <PolicyDescription policy={sealedOffersToDescribe(values)} />
    </div>
  );
}
