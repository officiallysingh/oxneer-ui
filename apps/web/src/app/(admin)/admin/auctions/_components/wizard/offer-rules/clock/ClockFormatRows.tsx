'use client';

import { Controller, useWatch } from 'react-hook-form';

import { useAuctionSetup, useOfferRulesScreen } from '../../../../_context';
import { offerRulesRowId } from '../../../../_hooks/useOfferRulesForm';
import {
  SHORTEST_RESPONSE_SECONDS,
  clockMoveOf,
  directionOfAuction,
  limitOf,
} from '../../../../_lib/wizard/clock';
import { ModelChoiceGroup } from '../../ui/ModelChoiceGroup';
import { MutedNote, WizardRow } from '../../ui/wizard-ui';
import { ShortTimeFields } from './ShortTimeFields';

function Problem({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1.5 text-[11px] text-destructive">
      {message}
    </p>
  );
}

/**
 * A clocked auction's part of the protocol: its format, and the one setting that format takes.
 * A first acceptance clock says what happens at its threshold, a last remaining one how long
 * each price can be confirmed. Which way the price moves follows from the two and is only said.
 */
export function ClockFormatRows() {
  const setup = useAuctionSetup();
  const { form } = useOfferRulesScreen();
  const { control, formState } = form;
  const { errors } = formState;
  const format = useWatch({ control, name: 'clockFormat' });
  const direction = directionOfAuction(setup.auction);
  const move = clockMoveOf(format, direction);
  const limit = limitOf(move);

  return (
    <>
      <WizardRow
        id={offerRulesRowId('clockFormat')}
        label="Clock format"
        description="How a round ends."
      >
        <Controller
          control={control}
          name="clockFormat"
          render={({ field }) => (
            <ModelChoiceGroup
              list="clockFormats"
              label="Clock format"
              sentences
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
        <MutedNote>
          In this {direction === 'FORWARD' ? 'forward' : 'reverse'} auction the price{' '}
          {move.falls ? 'falls' : 'rises'} to a {limit}.
        </MutedNote>
        <Problem message={errors.clockFormat?.message} />
      </WizardRow>

      {format === 'FIRST_ACCEPTANCE' ? (
        <WizardRow
          id={offerRulesRowId('onThreshold')}
          label={`At the ${limit}`}
          description={`What happens once the price has reached its ${limit}.`}
        >
          <Controller
            control={control}
            name="onThreshold"
            render={({ field }) => (
              <ModelChoiceGroup
                list="clockThresholdActions"
                label={`At the ${limit}`}
                sentences
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
          <Problem message={errors.onThreshold?.message} />
        </WizardRow>
      ) : (
        <WizardRow
          id={offerRulesRowId('responseTime')}
          label="Response time"
          description="How long each price, the opening price too, can be confirmed."
        >
          <Controller
            control={control}
            name="responseTime"
            render={({ field }) => (
              <ShortTimeFields
                label="Response time"
                value={field.value}
                onChange={(value) => {
                  form.clearErrors('responseTime');
                  field.onChange(value);
                }}
              />
            )}
          />
          <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
            At least {SHORTEST_RESPONSE_SECONDS} seconds, and no longer than the shortest tick of
            the clock rules.
          </p>
          <Problem message={errors.responseTime?.message} />
          <MutedNote>
            Several participants can stop at the same price, so a last remaining clock needs a way
            to break a tie: it is chosen on the Award screen.
          </MutedNote>
        </WizardRow>
      )}
    </>
  );
}
