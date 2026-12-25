'use client';

import { useId, useState } from 'react';
import { Switch } from '@oxneer/ui';

import type { PriceWindow } from '../../../../_lib/wizard/types';
import { Field, MoneyField } from '../../ui/wizard-ui';

/**
 * The jump guard of a percentage rule: limits in money on the move, whatever the percentage
 * gives. A fixed percentage needs the largest move only; a percentage range needs both.
 */
export function JumpGuardFields({
  rule,
  symbol,
  onChange,
}: {
  rule: PriceWindow;
  symbol: string;
  onChange: (change: Pick<PriceWindow, 'guardMin' | 'guardMax'>) => void;
}) {
  const id = useId();
  const [isOn, setIsOn] = useState(Boolean(rule.guardMin || rule.guardMax));
  const isRange = rule.type === 'RANGE';

  const switchTo = (on: boolean) => {
    setIsOn(on);
    // Switched off, the rule has no guard: what was typed is not sent later by mistake.
    if (!on) onChange({ guardMin: '', guardMax: '' });
  };

  return (
    <div className="space-y-2">
      <div className="flex items-start gap-2.5">
        <Switch id={`${id}-on`} checked={isOn} onCheckedChange={switchTo} aria-label="Jump guard" />
        <label htmlFor={`${id}-on`} className="text-xs leading-snug text-foreground">
          Jump guard
          <span className="block text-[11px] text-muted-foreground">
            Limits the move in money, whatever the percentage gives: a smaller move is raised to the
            min, a larger one is capped at the max.
          </span>
        </label>
      </div>
      {isOn && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Jump guard min" htmlFor={`${id}-min`} optional={!isRange}>
            <MoneyField
              id={`${id}-min`}
              value={rule.guardMin ?? ''}
              currency={symbol}
              onChange={(guardMin) => onChange({ guardMin, guardMax: rule.guardMax ?? '' })}
            />
          </Field>
          <Field label="Jump guard max" htmlFor={`${id}-max`}>
            <MoneyField
              id={`${id}-max`}
              value={rule.guardMax ?? ''}
              currency={symbol}
              onChange={(guardMax) => onChange({ guardMin: rule.guardMin ?? '', guardMax })}
            />
          </Field>
        </div>
      )}
    </div>
  );
}
