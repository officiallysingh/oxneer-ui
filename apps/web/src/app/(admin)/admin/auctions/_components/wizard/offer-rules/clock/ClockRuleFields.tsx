'use client';

import { useId } from 'react';

import { SegmentedControl, type SegmentOption } from '@/components/common/admin/SegmentedControl';

import {
  SHORTEST_TICK_SECONDS,
  limitOf,
  type ClockBasisName,
  type ClockMove,
} from '../../../../_lib/wizard/clock';
import type { PriceWindow } from '../../../../_lib/wizard/types';
import { Field, MoneyField } from '../../ui/wizard-ui';
import { LengthField } from '../open/PriceRuleFields';
import { PercentField } from '../open/PercentField';
import { ShortTimeFields } from './ShortTimeFields';

const BASES: SegmentOption<ClockBasisName>[] = [
  { value: 'AMOUNT_BASED', label: 'Amount', title: 'An amount of money at each tick' },
  {
    value: 'PERCENTAGE_BASED',
    label: 'Percentage',
    title: 'A percentage of the price at each tick',
  },
];

const capitalised = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

/**
 * The fields of one clock rule: by how much the price moves at each tick, how long each price
 * stands, where the clock stops, and how long the rule runs.
 */
export function ClockRuleFields({
  rule,
  label,
  isLast,
  symbol,
  move,
  onChange,
}: {
  rule: PriceWindow;
  /** "Rule 2", for the name of its group. */
  label: string;
  isLast: boolean;
  symbol: string;
  /** Which way the clock moves: it names the change and the threshold. */
  move: ClockMove;
  onChange: (change: Partial<PriceWindow>) => void;
}) {
  const id = useId();
  const basis = rule.clockBasis ?? 'AMOUNT_BASED';
  const changeLabel = move.falls ? 'Drops by' : 'Rises by';

  return (
    <div className="space-y-3">
      <SegmentedControl
        label={`${label} changes the price by`}
        options={BASES}
        value={basis}
        // An amount read as a percentage would mean something else: it is typed again.
        onChange={(clockBasis) => clockBasis !== basis && onChange({ clockBasis, value: '' })}
        className="flex w-full sm:inline-flex sm:w-auto"
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={changeLabel} htmlFor={`${id}-change`} hint="At each tick.">
          {basis === 'AMOUNT_BASED' ? (
            <MoneyField
              id={`${id}-change`}
              value={rule.value}
              currency={symbol}
              onChange={(value) => onChange({ value })}
            />
          ) : (
            <PercentField
              id={`${id}-change`}
              value={rule.value}
              onChange={(value) => onChange({ value })}
            />
          )}
        </Field>
        <Field
          label="Every"
          hint={`How long each price stands. At least ${SHORTEST_TICK_SECONDS} seconds.`}
        >
          <ShortTimeFields
            label="Every"
            value={rule.clockTick ?? ''}
            onChange={(clockTick) => onChange({ clockTick })}
          />
        </Field>
        <Field
          label={`${capitalised(limitOf(move))} price`}
          htmlFor={`${id}-stop`}
          hint={`The clock stops there. It lies ${move.falls ? 'below' : 'above'} the price the rule starts from.`}
        >
          <MoneyField
            id={`${id}-stop`}
            value={rule.clockStopAt}
            currency={symbol}
            onChange={(clockStopAt) => onChange({ clockStopAt })}
          />
        </Field>
        <LengthField rule={rule} isLast={isLast} onChange={(duration) => onChange({ duration })} />
      </div>
    </div>
  );
}
