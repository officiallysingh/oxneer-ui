'use client';

import { Button } from '@oxneer/ui';

import { amountWith } from '../../../../_lib/wizard/offer-rules';

/** The multiples a rule of steps is offered with. A saved one above them stays, to be switched off. */
const OFFERED = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const ascending = (one: number, other: number) => one - other;

/**
 * The multiples of one step a next offer may move the price by: ×1 to ×10, each switched on or
 * off, with the amounts they come to.
 */
export function StepMultiples({
  ruleLabel,
  chosen,
  stepAmount,
  symbol,
  onChange,
}: {
  /** "Rule 2", for the group's name. */
  ruleLabel: string;
  chosen: readonly number[];
  /** One step's amount, 0 while none is given. */
  stepAmount: number;
  symbol: string;
  onChange: (multiples: number[]) => void;
}) {
  const shown = [...new Set([...OFFERED, ...chosen])].sort(ascending);
  const toggle = (multiple: number) =>
    onChange(
      chosen.includes(multiple)
        ? chosen.filter((one) => one !== multiple)
        : [...chosen, multiple].sort(ascending),
    );
  const amounts = [...chosen]
    .sort(ascending)
    .map((multiple) => amountWith(symbol, multiple * stepAmount));

  return (
    <div className="space-y-1.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        An offer may move by
      </p>
      <div
        role="group"
        aria-label={`${ruleLabel}: multiples of the step`}
        className="flex flex-wrap gap-1.5"
      >
        {shown.map((multiple) => {
          const isOn = chosen.includes(multiple);
          return (
            <Button
              key={multiple}
              type="button"
              size="sm"
              variant={isOn ? 'secondary' : 'outline'}
              aria-pressed={isOn}
              onClick={() => toggle(multiple)}
              className="h-8 min-w-10 px-2 text-xs tabular-nums"
            >
              ×{multiple}
            </Button>
          );
        })}
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground">
        {chosen.length === 0
          ? 'Switch on at least one multiple.'
          : stepAmount > 0
            ? amounts.join(' · ')
            : 'Give the step to see the amounts.'}
      </p>
    </div>
  );
}
