'use client';

import { useId } from 'react';

import { SegmentedControl, type SegmentOption } from '@/components/common/admin/SegmentedControl';

import { durationOf, ruleMinutes } from '../../../../_lib/wizard/offer-rules';
import type { PriceWindow } from '../../../../_lib/wizard/types';
import { DurationFields, Field, MoneyField, MutedNote } from '../../ui/wizard-ui';
import { JumpGuardFields } from './JumpGuardFields';
import { PercentField } from './PercentField';
import { StepMultiples } from './StepMultiples';

type OpenRuleKind = Exclude<PriceWindow['type'], 'CLOCK'>;

/** Short enough to stand side by side on a phone; the tooltip has the whole name. */
const KINDS: SegmentOption<OpenRuleKind>[] = [
  { value: 'STEP', label: 'Fixed steps', title: 'Whole steps of one amount' },
  { value: 'PERCENT', label: 'Fixed %', title: 'A fixed percentage' },
  { value: 'RANGE', label: '% range', title: 'A percentage range' },
];

const NAME_OF_KIND: Record<OpenRuleKind, string> = {
  STEP: 'fixed steps',
  PERCENT: 'a fixed percentage',
  RANGE: 'a percentage range',
};

/** What a rule starts with when it becomes another kind: the old amount would mean something else. */
const START_OF_KIND: Record<OpenRuleKind, Partial<PriceWindow>> = {
  STEP: { value: '1000', maxValue: '', steps: [1, 2, 3, 5, 10], guardMin: '', guardMax: '' },
  PERCENT: { value: '2', maxValue: '', steps: [] },
  RANGE: { value: '2', maxValue: '5', steps: [] },
};

/** How long a rule runs: hours and minutes, or "until the close" for the last one. */
export function LengthField({
  rule,
  isLast,
  onChange,
}: {
  rule: PriceWindow;
  isLast: boolean;
  onChange: (duration: string) => void;
}) {
  if (isLast) {
    return (
      <Field label="Runs for">
        <p className="flex h-9 items-center rounded-md border border-dashed border-border px-3 text-xs text-muted-foreground">
          Until the close
        </p>
      </Field>
    );
  }
  const minutes = ruleMinutes(rule);
  const hours = String(Math.floor(minutes / 60));
  const rest = String(minutes % 60);
  return (
    <Field label="Runs for">
      <DurationFields
        hours={hours}
        minutes={rest}
        onHours={(value) => onChange(durationOf(value, rest))}
        onMinutes={(value) => onChange(durationOf(hours, value))}
      />
    </Field>
  );
}

/**
 * The fields of one price rule of an open auction: its kind, what a next offer must beat the
 * standing price by, how long it runs and, for a percentage, its jump guard.
 */
export function PriceRuleFields({
  rule,
  label,
  isLast,
  symbol,
  kindIsFixed = false,
  onChange,
}: {
  rule: PriceWindow;
  /** "Rule 2", for the names of its groups. */
  label: string;
  isLast: boolean;
  symbol: string;
  /** A saved rule keeps its kind: the backend refuses a change into another one. */
  kindIsFixed?: boolean;
  onChange: (change: Partial<PriceWindow>) => void;
}) {
  const id = useId();
  const kind: OpenRuleKind = rule.type === 'CLOCK' ? 'STEP' : rule.type;

  return (
    <div className="space-y-3">
      {kindIsFixed ? (
        <MutedNote>
          This rule is {NAME_OF_KIND[kind]} and stays that. For another kind, delete it and add a
          new one.
        </MutedNote>
      ) : (
        <SegmentedControl
          label={`${label} moves the price by`}
          options={KINDS}
          value={kind}
          onChange={(type) => type !== kind && onChange({ type, ...START_OF_KIND[type] })}
          className="flex w-full sm:inline-flex sm:w-auto"
        />
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {kind === 'STEP' && (
          <Field label="One step" htmlFor={`${id}-step`}>
            <MoneyField
              id={`${id}-step`}
              value={rule.value}
              currency={symbol}
              onChange={(value) => onChange({ value })}
            />
          </Field>
        )}
        {kind === 'PERCENT' && (
          <Field label="Percentage" htmlFor={`${id}-percent`}>
            <PercentField
              id={`${id}-percent`}
              value={rule.value}
              onChange={(value) => onChange({ value })}
            />
          </Field>
        )}
        {kind === 'RANGE' && (
          <>
            <Field label="From" htmlFor={`${id}-from`}>
              <PercentField
                id={`${id}-from`}
                value={rule.value}
                onChange={(value) => onChange({ value })}
              />
            </Field>
            <Field label="To" htmlFor={`${id}-to`}>
              <PercentField
                id={`${id}-to`}
                value={rule.maxValue}
                onChange={(maxValue) => onChange({ maxValue })}
              />
            </Field>
          </>
        )}
        <LengthField rule={rule} isLast={isLast} onChange={(duration) => onChange({ duration })} />
      </div>

      {kind === 'STEP' ? (
        <StepMultiples
          ruleLabel={label}
          chosen={rule.steps}
          stepAmount={parseFloat(rule.value) || 0}
          symbol={symbol}
          onChange={(steps) => onChange({ steps })}
        />
      ) : (
        // Keyed by the kind: a guard switched on for one kind is not carried to the other unseen.
        <JumpGuardFields key={kind} rule={rule} symbol={symbol} onChange={onChange} />
      )}
    </div>
  );
}
