'use client';

/**
 * One price rule of an open auction as the old wizard edits it: its kind, its amount or
 * percentage, its length. Moved here whole from the old Offer rules screen; T20-11 rebuilds it
 * with the jump guard and the changes of a saved rule.
 */
import { useId } from 'react';
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { Combobox, cn, type ComboboxOption } from '@oxneer/ui';

import { formatMoney, formatTime, parseDuration } from '../../../../_lib/wizard/summary';
import type { PriceWindow } from '../../../../_lib/wizard/types';
import { DurationFields, Field, MoneyField, inputClass } from '../../ui/wizard-ui';

const JUMPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const JUMP_PRESETS = [3, 5, 10];
const SWATCH = ['bg-primary/45', 'bg-primary/70', 'bg-primary'];

/** Toggle chips for the step multiples a bid may jump (×1 to ×10), with
 *  presets that select a whole 1–n range. Saved values above ×10 stay as
 *  extra chips so they can still be switched off. */
function JumpPicker({
  label,
  windowLabel,
  values,
  hint,
  stepAmount,
  currencyUnit,
  onChange,
}: {
  label: string;
  windowLabel: string;
  values: number[];
  hint: string;
  stepAmount: number;
  currencyUnit: string;
  onChange: (values: number[]) => void;
}) {
  const labelId = useId();
  const chips = [...new Set([...JUMPS, ...values])].sort((a, b) => a - b);
  const toggle = (jump: number) =>
    onChange(
      (values.includes(jump) ? values.filter((value) => value !== jump) : [...values, jump]).sort(
        (a, b) => a - b,
      ),
    );
  const range = (max: number) => JUMPS.filter((jump) => jump <= max);
  const isRange = (max: number) =>
    values.length === max && range(max).every((jump) => values.includes(jump));

  return (
    <div role="group" aria-labelledby={labelId} className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span id={labelId} className="text-xs font-medium text-foreground">
          {label}
        </span>
        <div className="flex items-center gap-1" role="group" aria-label={`${windowLabel} presets`}>
          {JUMP_PRESETS.map((max) => (
            <button
              key={max}
              type="button"
              aria-pressed={isRange(max)}
              aria-label={`Allow ×1 to ×${max}`}
              onClick={() => onChange(range(max))}
              className={cn(
                'rounded px-2 py-0.5 text-[11px] font-semibold tabular-nums transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                isRange(max) ? 'bg-primary/15 text-foreground' : 'text-primary hover:bg-primary/10',
              )}
            >
              1–{max}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {chips.map((jump) => {
          const on = values.includes(jump);
          return (
            <button
              key={jump}
              type="button"
              aria-pressed={on}
              aria-label={`${windowLabel}: ×${jump}, ${formatMoney(jump * stepAmount, currencyUnit)}`}
              title={formatMoney(jump * stepAmount, currencyUnit)}
              onClick={() => toggle(jump)}
              className={cn(
                'h-9 min-w-[44px] rounded-md border px-2.5 text-xs font-medium tabular-nums transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                on
                  ? 'border-primary bg-primary/25 text-foreground'
                  : 'border-input bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground',
              )}
            >
              ×{jump}
            </button>
          );
        })}
      </div>
      <p
        className={cn('text-[11px]', values.length ? 'text-muted-foreground' : 'text-destructive')}
      >
        {values.length ? hint : 'Pick at least one.'}
      </p>
    </div>
  );
}

export function windowMinutes(window: PriceWindow): number {
  const { hours, minutes } = parseDuration(window.duration);
  return hours * 60 + minutes;
}

function buildDuration(hours: string, minutes: string): string {
  const h = parseInt(hours, 10) || 0;
  const m = parseInt(minutes, 10) || 0;
  if (h && m) return `PT${h}H${m}M`;
  if (h) return `PT${h}H`;
  if (m) return `PT${m}M`;
  return 'PT0S';
}

export function lengthLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h} h ${m} min`;
  if (h) return `${h} h`;
  return `${m} min`;
}

/** The bids that are valid next from the opening price, for one window. */
function windowExample(
  window: PriceWindow,
  opening: string,
  forward: boolean,
  currency: string,
): string {
  const base = parseFloat(opening) || 0;
  if (!base)
    return `Enter ${forward ? 'an opening' : 'a starting'} price in Basics and unit to see examples.`;
  const sign = forward ? 1 : -1;
  const money = (value: number) => formatMoney(value, currency);
  const value = parseFloat(window.value) || 0;
  if (window.type === 'CLOCK') {
    return `${money(base)} → ${money(base + sign * value)} after ${window.clockEveryMinutes || 1} min, never ${
      forward ? 'above' : 'below'
    } ${money(parseFloat(window.clockStopAt) || 0)}`;
  }
  if (window.type === 'STEP') {
    if (!value || !window.steps.length) return '—';
    const jumps = [...window.steps].sort((a, b) => a - b);
    return (
      jumps
        .slice(0, 6)
        .map((jump) => money(base + sign * value * jump))
        .join(' · ') + (jumps.length > 6 ? ' · …' : '')
    );
  }
  if (window.type === 'PERCENT') return `exactly ${money(base * (1 + (sign * value) / 100))}`;
  const max = parseFloat(window.maxValue) || 0;
  const low = base * (1 + (sign * value) / 100);
  const high = base * (1 + (sign * max) / 100);
  return `${money(Math.min(low, high))} to ${money(Math.max(low, high))}`;
}

function PercentField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex h-9 items-center overflow-hidden rounded-md border border-input bg-background focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30">
      <input
        id={id}
        type="number"
        min={0}
        step="0.5"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-full w-full bg-transparent px-2.5 text-sm tabular-nums outline-hidden"
      />
      <span className="pr-2.5 text-xs text-muted-foreground">%</span>
    </div>
  );
}

export function WindowEditor({
  window,
  index,
  count,
  startMinute,
  start,
  clock,
  forward,
  symbol,
  currencyUnit,
  openingPrice,
  softClose,
  onChange,
  onMove,
  onRemove,
}: {
  window: PriceWindow;
  index: number;
  count: number;
  startMinute: number;
  start: string;
  clock: boolean;
  forward: boolean;
  symbol: string;
  currencyUnit: string;
  openingPrice: string;
  softClose: boolean;
  onChange: (patch: Partial<PriceWindow>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const n = index + 1;
  const isLast = index === count - 1;
  const noun = forward ? 'bid' : 'ask';
  const { hours, minutes } = parseDuration(window.duration);
  const startMs = Date.parse(start);
  const at = (minute: number) =>
    Number.isFinite(startMs)
      ? formatTime(new Date(startMs + minute * 60_000).toISOString())
      : minute
        ? `+${lengthLabel(minute)}`
        : 'Start';
  const length = hours * 60 + minutes;
  const span = isLast
    ? `${count === 1 ? 'Whole auction · ' : ''}${at(startMinute)} → ${clock ? 'clock stops' : 'close'}`
    : `${at(startMinute)} → ${at(startMinute + length)} · ${lengthLabel(length)}`;
  const stepAmount = parseFloat(window.value) || 0;

  const moveOptions: ComboboxOption[] = [
    {
      value: 'STEP',
      label: `Fixed step (${symbol} × jumps)`,
      description: `Each ${noun} moves the price by whole steps of one amount.`,
    },
    {
      value: 'PERCENT',
      label: 'Fixed percentage',
      description: `Each ${noun} moves the price by the same percentage.`,
    },
    {
      value: 'RANGE',
      label: 'Percentage range',
      description: `Each ${noun} moves the price by a percentage between two limits.`,
    },
  ];

  return (
    <div className="rounded-md border border-border bg-background">
      <div className="flex flex-wrap items-center gap-2 border-b border-border/60 px-3 py-2">
        <span aria-hidden className={cn('h-3 w-3 rounded-sm', SWATCH[index % SWATCH.length])} />
        <span className="text-xs font-semibold text-foreground">Rule {n}</span>
        <span className="text-[11px] tabular-nums text-muted-foreground">{span}</span>
        <div className="ml-auto flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            aria-label={`Move rule ${n} earlier`}
            className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"
          >
            <ChevronUp className="h-3.5 w-3.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={isLast}
            aria-label={`Move rule ${n} later`}
            className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"
          >
            <ChevronDown className="h-3.5 w-3.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={onRemove}
            disabled={count === 1}
            aria-label={`Remove rule ${n}`}
            className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      </div>

      <div className="space-y-2.5 px-3 py-2.5">
        {/* One row: how the price moves, by how much, and for how long. */}
        <div className={cn('grid gap-3 sm:grid-cols-2', !clock && 'lg:grid-cols-3')}>
          {clock ? (
            <Field label="Price moves by">
              <div className="flex h-9 items-center rounded-md border border-dashed border-border px-3 text-xs text-muted-foreground">
                Automatic clock
              </div>
            </Field>
          ) : (
            <Field label="Price moves by" htmlFor={`${id}-type`}>
              <Combobox
                id={`${id}-type`}
                aria-label={`Rule ${n} price moves by`}
                value={window.type}
                options={moveOptions}
                onChange={(type) => onChange({ type: type as PriceWindow['type'] })}
              />
            </Field>
          )}
          {window.type === 'STEP' && (
            <Field label="One step" htmlFor={`${id}-step`}>
              <MoneyField
                id={`${id}-step`}
                value={window.value}
                currency={symbol}
                onChange={(value) => onChange({ value })}
              />
            </Field>
          )}
          {window.type === 'PERCENT' && (
            <Field label={`Each ${noun} moves`} htmlFor={`${id}-pct`}>
              <PercentField
                id={`${id}-pct`}
                value={window.value}
                onChange={(value) => onChange({ value })}
              />
            </Field>
          )}
          {window.type === 'RANGE' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="At least" htmlFor={`${id}-min`}>
                <PercentField
                  id={`${id}-min`}
                  value={window.value}
                  onChange={(value) => onChange({ value })}
                />
              </Field>
              <Field label="At most" htmlFor={`${id}-max`}>
                <PercentField
                  id={`${id}-max`}
                  value={window.maxValue}
                  onChange={(maxValue) => onChange({ maxValue })}
                />
              </Field>
            </div>
          )}
          <Field label={isLast ? 'Runs' : 'Runs for'}>
            {isLast ? (
              <div className="flex h-9 items-center rounded-md border border-dashed border-border px-3 text-xs text-muted-foreground">
                {clock
                  ? 'Until the clock stops'
                  : `Until the close${softClose ? ' and any extension' : ''}`}
              </div>
            ) : (
              <DurationFields
                hours={String(hours)}
                minutes={String(minutes)}
                onHours={(value) => onChange({ duration: buildDuration(value, String(minutes)) })}
                onMinutes={(value) => onChange({ duration: buildDuration(String(hours), value) })}
              />
            )}
          </Field>
        </div>

        {window.type === 'STEP' && (
          <JumpPicker
            label={`${forward ? 'Bidders' : 'Suppliers'} may jump`}
            windowLabel={`Rule ${n}`}
            values={window.steps}
            hint={`Pick every number of steps one ${noun} may move the price. A${forward ? '' : 'n'} ${noun} of ×3 moves it by ${formatMoney(3 * stepAmount, currencyUnit)}.`}
            stepAmount={stepAmount}
            currencyUnit={currencyUnit}
            onChange={(steps) => onChange({ steps })}
          />
        )}

        {window.type === 'CLOCK' && (
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={forward ? 'Price rises by' : 'Price drops by'} htmlFor={`${id}-tick`}>
              <MoneyField
                id={`${id}-tick`}
                value={window.value}
                currency={symbol}
                onChange={(value) => onChange({ value })}
              />
            </Field>
            <Field label="Every" htmlFor={`${id}-every`}>
              <div className="flex items-center gap-1.5">
                <input
                  id={`${id}-every`}
                  type="number"
                  min={1}
                  value={window.clockEveryMinutes}
                  onChange={(event) => onChange({ clockEveryMinutes: event.target.value })}
                  className={cn(inputClass, 'h-9 w-20 tabular-nums')}
                />
                <span className="text-xs text-muted-foreground">min</span>
              </div>
            </Field>
            <Field label="Stops at" htmlFor={`${id}-stop`}>
              <MoneyField
                id={`${id}-stop`}
                value={window.clockStopAt}
                currency={symbol}
                onChange={(clockStopAt) => onChange({ clockStopAt })}
              />
            </Field>
          </div>
        )}

        <p className="rounded bg-muted/50 px-2.5 py-1.5 text-[11px] text-muted-foreground">
          <span className="font-semibold text-foreground">
            {clock
              ? `Clock from ${formatMoney(parseFloat(openingPrice) || 0, currencyUnit)}`
              : `Next valid ${noun}s from ${formatMoney(parseFloat(openingPrice) || 0, currencyUnit)}`}
          </span>{' '}
          {windowExample(window, openingPrice, forward, currencyUnit)}
        </p>
      </div>
    </div>
  );
}
