'use client';

import { Skeleton, Tooltip, TooltipContent, TooltipTrigger, cn } from '@oxneer/ui';

import { useAuctionLookups } from '../../../_hooks/useAuctionLookups';
import { withSaved } from '../../../_lib/wizard/lookups';
import type { BasicsState } from '../../../_lib/wizard/types';
import { ListNotRead } from '../ui/ListNotRead';
import { Field, WizardRow, selectClass, subLabelClass } from '../ui/wizard-ui';
import { StartEmailField } from './StartEmailField';

/** Stand in for the rounding modes while they are read for the first time. */
const ROUNDING_PLACEHOLDERS = ['first', 'second', 'third', 'fourth'];

const decimalsText = (decimals: number) =>
  decimals === 0 ? 'no decimal places' : `${decimals} decimal places`;

/** The auction's currency, time zone and rounding, and when the email about its start goes out. */
export function RegionalSettingsRow({
  form,
  onChange,
  errors,
}: {
  form: BasicsState;
  onChange: (patch: Partial<BasicsState>) => void;
  errors: Record<string, string>;
}) {
  const lookups = useAuctionLookups(form.currencyUnit);
  // Until a list is read, a field shows what the auction has by its name.
  const currencyOptions = withSaved(lookups.currencies, form.currencyUnit, (value) => ({
    value,
    label: value,
    symbol: value,
    decimals: 2,
  }));
  const timeZoneOptions = withSaved(lookups.timeZones, form.timeZone, (value) => ({
    value,
    label: value,
    offset: '',
    isDefault: false,
  }));
  const decimals =
    currencyOptions.find((option) => option.value === form.currencyUnit)?.decimals ?? 2;
  const roundingOptions = lookups.roundingModes;

  return (
    <WizardRow
      label="Regional settings"
      description="Currency, time zone and how calculated amounts are rounded."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Currency" htmlFor="currency" error={errors.currency}>
          <select
            id="currency"
            value={form.currencyUnit}
            onChange={(e) => onChange({ currencyUnit: e.target.value })}
            aria-describedby="currency-hint"
            className={selectClass}
          >
            {currencyOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <p id="currency-hint" className="mt-1.5 text-[11px] text-muted-foreground">
            {form.currencyUnit} amounts use {decimalsText(decimals)}. Set by the currency, so
            prices, fees and payments always match what can be charged.
          </p>
        </Field>
        <Field label="Time zone" htmlFor="timezone">
          <select
            id="timezone"
            value={form.timeZone}
            onChange={(e) => onChange({ timeZone: e.target.value })}
            className={selectClass}
          >
            {timeZoneOptions.map((zone) => (
              <option key={zone.value} value={zone.value}>
                {zone.offset ? `${zone.label} (${zone.offset})` : zone.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {lookups.failed && (
        <div className="mt-3">
          <ListNotRead
            what="The currencies, time zones or rounding modes"
            onReadAgain={lookups.readAgain}
          />
        </div>
      )}
      <div className="mt-3 space-y-1.5">
        <p id="rounding-label" className={subLabelClass}>
          Rounding mode
        </p>
        <div
          role="radiogroup"
          aria-labelledby="rounding-label"
          aria-describedby="rounding-hint"
          className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
        >
          {lookups.isPending &&
            roundingOptions.length === 0 &&
            ROUNDING_PLACEHOLDERS.map((placeholder) => (
              <Skeleton key={placeholder} className="h-14 rounded-md" />
            ))}
          {roundingOptions.map((mode) => {
            const selected = form.roundingMode === mode.value;
            const card = (
              <button
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange({ roundingMode: mode.value })}
                className={cn(
                  'flex h-full w-full flex-col items-start gap-1 rounded-md border px-3 py-2.5 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                  selected
                    ? 'border-primary bg-primary/10'
                    : 'border-border bg-background hover:border-primary/40',
                )}
              >
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-foreground">{mode.label}</span>
                  {mode.recommended && (
                    <span className="rounded-full bg-success/15 px-1.5 py-0.5 text-[10px] font-medium text-success">
                      Recommended
                    </span>
                  )}
                </span>
                {mode.summary && (
                  <span className="text-[11px] text-muted-foreground">{mode.summary}</span>
                )}
              </button>
            );
            // Hovering or focusing a mode shows what it does and when to use it.
            return (
              <Tooltip key={mode.value}>
                <TooltipTrigger asChild>{card}</TooltipTrigger>
                <TooltipContent className="max-w-xs space-y-1.5 text-xs leading-relaxed">
                  <p className="font-semibold">{mode.label}</p>
                  {mode.description && <p>{mode.description}</p>}
                  {mode.examples.length > 0 && (
                    <table className="w-full font-mono tabular-nums">
                      <thead>
                        <tr className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          <th className="text-left font-medium">Calculated</th>
                          <th className="text-right font-medium">Rounded</th>
                        </tr>
                      </thead>
                      <tbody>
                        {mode.examples.map((example) => (
                          <tr key={example.calculated}>
                            <td>{example.calculated}</td>
                            <td className="text-right font-semibold">{example.rounded}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {mode.useWhen && <p className="text-muted-foreground">{mode.useWhen}</p>}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
        <p id="rounding-hint" className="text-[11px] text-muted-foreground">
          Applies to every amount the platform works out, such as percentage prices, fees and
          deposits. Amounts are kept to {decimalsText(decimals)}, as the currency sets. Hover over
          an option for an example.
        </p>
        {errors.roundingMode && (
          <p role="alert" className="text-[11px] text-destructive">
            {errors.roundingMode}
          </p>
        )}
      </div>
      <StartEmailField form={form} onChange={onChange} error={errors.startEmail} />
    </WizardRow>
  );
}
