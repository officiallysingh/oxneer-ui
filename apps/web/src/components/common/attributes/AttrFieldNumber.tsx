'use client';

import type { HTMLAttributes } from 'react';
import { Minus, Plus, Star } from 'lucide-react';
import { Button, Input, Slider, cn } from '@oxneer/ui';

import { dataTypeOf, kindOf, ruleOf } from '@/lib/attributes/definition';
import { numberValueOf, textOf } from '@/lib/attributes/form-values';

import {
  Adorned,
  adornClassOf,
  boxClassOf,
  isLocked,
  namingOf,
  numberOf,
  type AttrControlProps,
} from './AttrFieldParts';

type InputMode = HTMLAttributes<HTMLInputElement>['inputMode'];

const HIGHEST_RATING = 10;

/** The smallest and the largest number: as the designer wrote them, else as the rules say. */
function boundsOf({ definition, attrs }: AttrControlProps) {
  return {
    min: numberOf(attrs['html:min'] ?? ruleOf(definition, 'MIN')?.min),
    max: numberOf(attrs['html:max'] ?? ruleOf(definition, 'MAX')?.max),
  };
}

/** A whole or a decimal number: typed, or by a slider, a stepper or stars where the designer asks. */
export function AttrFieldNumber(props: AttrControlProps) {
  const { definition, attrs, value, onChange, id, required, readOnly, disabled } = props;
  const component = attrs['ui:component'];
  const isWhole = kindOf(definition) === 'WHOLE_NUMBER';
  const keep = (typed: string) => onChange(numberValueOf(dataTypeOf(definition), typed));

  if (component === 'slider') return <NumberSlider {...props} onType={keep} />;
  if (component === 'stepper') return <NumberStepper {...props} onType={keep} />;
  if (component === 'rating' && isWhole) return <NumberRating {...props} onType={keep} />;

  const { min, max } = boundsOf(props);
  return (
    <Adorned prefix={attrs['form:prefix']} suffix={attrs['form:suffix']}>
      <Input
        id={id}
        type="number"
        inputMode={(attrs['html:inputmode'] as InputMode) ?? (isWhole ? 'numeric' : 'decimal')}
        step={attrs['html:step'] ?? (isWhole ? '1' : 'any')}
        min={min}
        max={max}
        value={textOf(value)}
        placeholder={attrs['html:placeholder']}
        readOnly={readOnly}
        disabled={disabled}
        required={required}
        onChange={(event) => keep(event.target.value)}
        className={cn(boxClassOf(attrs), adornClassOf(attrs))}
        {...namingOf(props)}
      />
    </Adorned>
  );
}

type NumberWidgetProps = AttrControlProps & { onType: (typed: string) => void };

function NumberSlider(props: NumberWidgetProps) {
  const { attrs, value, onType } = props;
  const bounds = boundsOf(props);
  const min = bounds.min ?? 0;
  const max = bounds.max ?? 100;
  const typed = textOf(value);
  const current = typed === '' ? min : Number(typed);
  const withUnit = (number: number) =>
    `${attrs['form:prefix'] ?? ''}${number.toLocaleString()}${attrs['form:suffix'] ?? ''}`;

  return (
    <div className="space-y-1.5 pt-1">
      <div className="flex items-center gap-3">
        <Slider
          min={min}
          max={max}
          step={numberOf(attrs['html:step']) ?? 1}
          value={[Number.isFinite(current) ? current : min]}
          onValueChange={([picked]) => onType(String(picked))}
          disabled={isLocked(props)}
          className="flex-1"
          {...namingOf(props)}
        />
        <span className="min-w-12 shrink-0 text-right text-sm tabular-nums text-foreground">
          {typed === '' ? '—' : withUnit(current)}
        </span>
      </div>
      <div className="flex justify-between text-xs tabular-nums text-muted-foreground">
        <span>{withUnit(min)}</span>
        <span>{withUnit(max)}</span>
      </div>
    </div>
  );
}

function NumberStepper(props: NumberWidgetProps) {
  const { attrs, value, onType, id } = props;
  const { min, max } = boundsOf(props);
  const step = numberOf(attrs['html:step']) ?? 1;
  const locked = isLocked(props);
  const typed = textOf(value);
  const current = typed === '' ? 0 : Number(typed);
  const within = (number: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, number));

  return (
    <div className="flex w-fit items-center gap-1">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={`Decrease ${props.label}`}
        disabled={locked || (min !== undefined && current <= min)}
        onClick={() => onType(String(within(current - step)))}
      >
        <Minus className="h-4 w-4" aria-hidden />
      </Button>
      <Input
        id={id}
        type="number"
        value={typed}
        min={min}
        max={max}
        step={step}
        disabled={locked}
        onChange={(event) => onType(event.target.value)}
        className={cn(
          'w-20 text-center tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
          boxClassOf(attrs),
        )}
        {...namingOf(props)}
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={`Increase ${props.label}`}
        disabled={locked || (max !== undefined && current >= max)}
        onClick={() => onType(String(within(current + step)))}
      >
        <Plus className="h-4 w-4" aria-hidden />
      </Button>
    </div>
  );
}

function NumberRating(props: NumberWidgetProps) {
  const { attrs, value, onType } = props;
  const stars = Math.max(1, Math.min(HIGHEST_RATING, numberOf(attrs['ui:max']) ?? 5));
  const current = Number(textOf(value)) || 0;
  // A group of buttons can't be marked invalid; the sentence under it says what is wrong.
  const naming = namingOf({ ...props, invalid: false });

  return (
    <div role="group" className="flex items-center gap-0.5 pt-0.5" {...naming}>
      {Array.from({ length: stars }, (_, index) => index + 1).map((star) => (
        <button
          key={star}
          type="button"
          disabled={isLocked(props)}
          aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
          aria-pressed={current === star}
          onClick={() => onType(current === star ? '' : String(star))}
          className="rounded-sm p-0.5 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed"
        >
          <Star
            aria-hidden
            className={cn(
              'h-6 w-6',
              current >= star
                ? 'fill-warning text-warning'
                : 'text-muted-foreground/30 hover:text-warning/60',
            )}
          />
        </button>
      ))}
      {current > 0 && (
        <span className="ml-1.5 text-xs tabular-nums text-muted-foreground">
          {current}/{stars}
        </span>
      )}
    </div>
  );
}
