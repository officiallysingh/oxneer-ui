'use client';

import { useId } from 'react';
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { SegmentedControl, type SegmentOption } from '@/components/common/admin/SegmentedControl';
import Tip from '@/components/common/admin/Tip';

import { durationOf, priceRuleSummary, ruleMinutes } from '../../../../_lib/wizard/offer-rules';
import type { PriceWindow } from '../../../../_lib/wizard/types';
import { DurationFields, Field, MoneyField } from '../../ui/wizard-ui';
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

/** What a rule starts with when it becomes another kind: the old amount would mean something else. */
const START_OF_KIND: Record<OpenRuleKind, Partial<PriceWindow>> = {
  STEP: { value: '1000', maxValue: '', steps: [1, 2, 3, 5, 10], guardMin: '', guardMax: '' },
  PERCENT: { value: '2', maxValue: '', steps: [] },
  RANGE: { value: '2', maxValue: '5', steps: [] },
};

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tip label={label}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
        className="h-8 w-8 text-muted-foreground"
      >
        {children}
      </Button>
    </Tip>
  );
}

/** How long a rule runs: hours and minutes, or "until the close" for the last one. */
function LengthField({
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
 * One price rule of an open auction while it is edited: its kind, what a next offer must beat
 * the standing price by, how long it runs and, for a percentage, its jump guard.
 */
export function PriceRuleCard({
  rule,
  index,
  count,
  symbol,
  onChange,
  onMove,
  onRemove,
}: {
  rule: PriceWindow;
  index: number;
  count: number;
  symbol: string;
  onChange: (change: Partial<PriceWindow>) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const number = index + 1;
  const label = `Rule ${number}`;
  const isLast = index === count - 1;
  const kind: OpenRuleKind = rule.type === 'CLOCK' ? 'STEP' : rule.type;

  return (
    <div role="group" aria-label={label} className="rounded-md border border-border bg-background">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border/60 px-3 py-1.5">
        <span className="text-xs font-semibold text-foreground">{label}</span>
        <span className="min-w-0 flex-1 text-[11px] text-muted-foreground">
          {priceRuleSummary(rule, symbol, isLast)}
        </span>
        <div className="flex items-center">
          <IconButton
            label={`Move rule ${number} earlier`}
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            <ChevronUp className="h-4 w-4" aria-hidden />
          </IconButton>
          <IconButton
            label={`Move rule ${number} later`}
            disabled={isLast}
            onClick={() => onMove(1)}
          >
            <ChevronDown className="h-4 w-4" aria-hidden />
          </IconButton>
          <IconButton label={`Remove rule ${number}`} disabled={count === 1} onClick={onRemove}>
            <Trash2 className="h-4 w-4" aria-hidden />
          </IconButton>
        </div>
      </div>

      <div className="space-y-3 px-3 py-3">
        <SegmentedControl
          label={`${label} moves the price by`}
          options={KINDS}
          value={kind}
          onChange={(type) => type !== kind && onChange({ type, ...START_OF_KIND[type] })}
          className="flex w-full sm:inline-flex sm:w-auto"
        />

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
          <LengthField
            rule={rule}
            isLast={isLast}
            onChange={(duration) => onChange({ duration })}
          />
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
    </div>
  );
}
