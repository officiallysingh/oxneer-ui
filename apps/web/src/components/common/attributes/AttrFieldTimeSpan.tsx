'use client';

import { Input, cn } from '@oxneer/ui';

import { dataTypeOf } from '@/lib/attributes/definition';
import { textOf } from '@/lib/attributes/form-values';
import { parseDuration, parsePeriod } from '@/lib/attributes/values';

import { Adorned, boxClassOf, isLocked, type AttrControlProps } from './AttrFieldParts';

interface Unit {
  /** Shown after the number. */
  short: string;
  /** Said with the field's label: "Warranty left, years". */
  name: string;
  /** The letter of the unit in the text the backend reads (`P1Y6M`, `PT2H30M`). */
  letter: string;
  most?: number;
}

const OF_A_DURATION: readonly Unit[] = [
  { short: 'hr', name: 'hours', letter: 'H' },
  { short: 'min', name: 'minutes', letter: 'M', most: 59 },
  { short: 'sec', name: 'seconds', letter: 'S', most: 59 },
];

const OF_A_PERIOD: readonly Unit[] = [
  { short: 'yr', name: 'years', letter: 'Y' },
  { short: 'mo', name: 'months', letter: 'M' },
  { short: 'd', name: 'days', letter: 'D' },
];

/**
 * A length of time: hours, minutes and seconds (`PT2H30M`), or years, months and days (`P1Y6M`).
 * With every part at zero nothing is entered.
 */
export function AttrFieldTimeSpan(props: AttrControlProps) {
  const { definition, value, onChange } = props;
  const isDuration = dataTypeOf(definition) === 'DURATION';
  const units = isDuration ? OF_A_DURATION : OF_A_PERIOD;
  const typed = textOf(value);
  const amounts = isDuration ? amountsOfDuration(typed) : amountsOfPeriod(typed);

  function keep(next: number[]) {
    const parts = units.map((unit, index) => (next[index] ? `${next[index]}${unit.letter}` : ''));
    const written = parts.join('');
    if (written === '') onChange(undefined);
    else onChange(isDuration ? `PT${written}` : `P${written}`);
  }

  return (
    <div className="flex gap-2">
      {units.map((unit, index) => (
        <div key={unit.name} className="min-w-0 flex-1">
          <Adorned suffix={unit.short}>
            <Input
              id={index === 0 ? props.id : undefined}
              type="number"
              inputMode="numeric"
              min={0}
              max={unit.most}
              value={amounts[index] || ''}
              placeholder="0"
              disabled={isLocked(props)}
              aria-label={`${props.label}, ${unit.name}`}
              aria-describedby={props.describedBy}
              aria-invalid={props.invalid || undefined}
              onChange={(event) => {
                const next = [...amounts];
                next[index] = Math.max(0, Number.parseInt(event.target.value, 10) || 0);
                keep(next);
              }}
              className={cn('min-w-0 flex-1 rounded-r-none tabular-nums', boxClassOf(props.attrs))}
            />
          </Adorned>
        </div>
      ))}
    </div>
  );
}

function amountsOfDuration(text: string): number[] {
  const { hours, minutes, seconds } = parseDuration(text);
  return [hours, minutes, seconds];
}

function amountsOfPeriod(text: string): number[] {
  const { years, months, days } = parsePeriod(text);
  return [years, months, days];
}
