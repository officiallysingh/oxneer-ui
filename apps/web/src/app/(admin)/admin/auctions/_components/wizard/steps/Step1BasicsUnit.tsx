'use client';

import { useMemo, useState } from 'react';
import { Package, Trash2 } from 'lucide-react';
import { Skeleton, Switch, Tooltip, TooltipContent, TooltipTrigger, cn } from '@oxneer/ui';
import type { ListingSummaryVM } from '@oxneer/api/legacy';
import { ListingPicker } from '../basics/ListingPicker';
import { ListingViewDialog } from '../../../../listings/_components/ListingViewDialog';
import { useAuctionLookups } from '../../../_hooks/useAuctionLookups';
import { withSaved } from '../../../_lib/wizard/lookups';
import { ListNotRead } from '../ui/ListNotRead';
import { ModelChoiceGroup } from '../ui/ModelChoiceGroup';
import type { BasicsState, SelectedListing } from '../../../_lib/wizard/types';
import {
  ChoiceCardGroup,
  Field,
  MoneyField,
  WizardRow,
  WizardSection,
  inputClass,
  selectClass,
} from '../ui/wizard-ui';
import { formatMoney } from '../../../_lib/wizard/summary';
import { PRESETS } from '../../../_lib/wizard/steps';

const subLabelClass = 'text-[10px] font-semibold uppercase tracking-wider text-muted-foreground';

/** Stand in for the rounding modes while they are read for the first time. */
const ROUNDING_PLACEHOLDERS = ['first', 'second', 'third', 'fourth'];

const decimalsText = (decimals: number) =>
  decimals === 0 ? 'no decimal places' : `${decimals} decimal places`;

export function Step1BasicsUnit({
  form,
  onChange,
  errors,
}: {
  form: BasicsState;
  onChange: (patch: Partial<BasicsState>) => void;
  errors: Record<string, string>;
}) {
  const [viewListingId, setViewListingId] = useState<string | null>(null);
  const isForward = form.direction === 'FORWARD';
  const isSingle = form.unitType === 'SINGLE_UNIT';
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
  const currency = currencyOptions.find((option) => option.value === form.currencyUnit);
  const symbol = currency?.symbol || form.currencyUnit;
  const decimals = currency?.decimals ?? 2;
  const roundingOptions = lookups.roundingModes;
  const openingLabel = isForward ? 'Opening price' : 'Starting price';
  const reserveLabel = isForward ? 'Reserve price' : 'Maximum price';
  const who = isForward ? 'bidders' : 'suppliers';
  const Who = isForward ? 'Bidders' : 'Suppliers';
  const totalQuantity = useMemo(
    () => form.items.reduce((sum, item) => sum + (parseInt(item.quantity, 10) || 1), 0),
    [form.items],
  );

  const addListing = (
    id: string,
    name: string,
    summary: ListingSummaryVM & { subCategoryId?: string },
    quantity: string,
  ) => {
    const nextItem: SelectedListing = {
      id,
      name,
      description: summary.description,
      quantity: quantity || '1',
      availableQuantity: summary.availableQuantity,
      subCategoryId: summary.subCategoryId,
      summary,
    };
    const items = isSingle
      ? [nextItem]
      : form.items.some((item) => item.id === id)
        ? form.items
        : [...form.items, nextItem];
    // Keep the unit type the user chose — adding a second item to a Bundle or
    // removing one from it must not silently switch Single Unit / Bundle.
    onChange({ items, unitName: form.unitName || name });
  };

  const removeItem = (id: string) => {
    onChange({ items: form.items.filter((item) => item.id !== id) });
  };

  const setQuantity = (id: string, quantity: string) => {
    const cleaned = Math.max(1, parseInt(quantity, 10) || 1);
    onChange({
      items: form.items.map((item) =>
        item.id === id ? { ...item, quantity: String(cleaned) } : item,
      ),
    });
  };

  return (
    <div className="space-y-3">
      <WizardSection
        title="The auction"
        hint={isForward ? 'How it runs, and who can join.' : 'How it runs, and who can join.'}
      >
        <WizardRow label="Auction type" description="Decides how rounds and stages run.">
          <ModelChoiceGroup
            list="auctionTypes"
            label="Auction type"
            columns={3}
            value={form.format}
            // The backend lists the types that are built: today the one a new auction has.
            onChange={(format) => onChange({ format: format as BasicsState['format'] })}
          />
        </WizardRow>

        {/* Before Direction: a preset sets the direction, so choosing one after
            picking a direction would quietly overwrite it. */}
        <WizardRow
          label="Preset"
          description="Optional. Sets the direction, offer rules and award to a standard setup. You can still change anything."
        >
          <Field label="Start from" htmlFor="preset" className="max-w-md">
            <select
              id="preset"
              value={form.preset}
              onChange={(e) => onChange({ preset: e.target.value })}
              className={selectClass}
            >
              {PRESETS.map((preset) => (
                <option key={preset.value} value={preset.value}>
                  {preset.label}
                </option>
              ))}
            </select>
          </Field>
        </WizardRow>

        <WizardRow
          label="Direction and access"
          description="Selling or buying, and who can join. Private auctions are invite-only: you invite people after you publish."
        >
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="space-y-1.5">
              <p className={subLabelClass}>Direction</p>
              <ModelChoiceGroup
                list="directions"
                label="Direction"
                value={form.direction}
                onChange={(direction) =>
                  onChange({ direction: direction as BasicsState['direction'] })
                }
              />
            </div>
            <div className="space-y-1.5">
              <p className={subLabelClass}>Who can join</p>
              <ModelChoiceGroup
                list="accessibilities"
                label="Who can join"
                value={form.accessibility}
                onChange={(accessibility) =>
                  onChange({ accessibility: accessibility as BasicsState['accessibility'] })
                }
              />
            </div>
          </div>
        </WizardRow>

        <WizardRow label="About the auction" description="What bidders see first.">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title" htmlFor="title" error={errors.title}>
              <input
                id="title"
                value={form.title}
                maxLength={100}
                onChange={(e) => onChange({ title: e.target.value })}
                placeholder={
                  isForward ? 'Used car sale: Toyota Innova 2019' : 'School uniform supply'
                }
                className={inputClass}
              />
            </Field>
            <Field label="Reference ID" htmlFor="referenceId" optional>
              <input
                id="referenceId"
                value={form.referenceId}
                onChange={(e) => onChange({ referenceId: e.target.value })}
                placeholder="e.g. AXN_0001"
                className={cn(inputClass, 'font-mono')}
              />
            </Field>
          </div>
          <Field label="Description" htmlFor="description" optional className="mt-3">
            <textarea
              id="description"
              rows={3}
              value={form.description}
              maxLength={2000}
              onChange={(e) => onChange({ description: e.target.value })}
              placeholder={
                isForward
                  ? 'What bidders should know before they join'
                  : 'What suppliers should know before they join'
              }
              className={cn(inputClass, 'resize-y')}
            />
          </Field>
        </WizardRow>

        <WizardRow
          label="Regional settings"
          description="Currency, time zone and how calculated amounts are rounded."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Currency" htmlFor="currency">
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
              deposits. Amounts are kept to {decimalsText(decimals)}, as the currency sets. Hover
              over an option for an example.
            </p>
          </div>
        </WizardRow>
      </WizardSection>

      <WizardSection
        title="The unit"
        hint={
          isForward
            ? 'What you are selling. A Single Unit or a Bundle is won whole by one winner.'
            : 'What you are buying. A Single Unit or a Bundle is awarded whole to one supplier.'
        }
      >
        <WizardRow
          label="Unit type"
          description={
            isForward
              ? 'Single Units and Bundles are atomic: one price, one winner, no partial awards.'
              : 'Single Units and Bundles are atomic: one price, one winner, no partial awards.'
          }
        >
          <ModelChoiceGroup
            list="unitTypes"
            label="Unit type"
            value={form.unitType}
            onChange={(next) => {
              const unitType = next as BasicsState['unitType'];
              // A Single Unit holds one listing.
              onChange(
                unitType === 'SINGLE_UNIT'
                  ? { unitType, items: form.items.slice(0, 1) }
                  : { unitType },
              );
            }}
          />
        </WizardRow>

        <WizardRow
          label="Name"
          description={
            isForward
              ? 'What bidders see as the thing being sold.'
              : 'What suppliers see as the thing being bought.'
          }
        >
          <Field label="Unit name" htmlFor="unitName" error={errors.unitName}>
            <input
              id="unitName"
              value={form.unitName}
              maxLength={160}
              onChange={(e) => onChange({ unitName: e.target.value })}
              placeholder={isForward ? 'Toyota Innova 2019' : '1,000 school uniforms'}
              className={inputClass}
            />
          </Field>
        </WizardRow>

        <WizardRow
          label={isForward ? 'Items' : 'Required items'}
          description={
            isForward
              ? 'Pick listings from your catalogue. Quantities are reserved from stock, so the same stock cannot be offered twice.'
              : 'Describe what you need. Reverse auctions buy against a requirement, so no stock is reserved.'
          }
        >
          <div className="space-y-2">
            <ListingPicker
              selectedIds={form.items.map((item) => item.id)}
              single={isSingle}
              forward={isForward}
              onAdd={(listing) => addListing(listing.id, listing.name, listing, '1')}
            />
            {form.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border px-4 py-6 text-center">
                <Package className="h-7 w-7 text-muted-foreground/40" aria-hidden />
                <p className="text-xs text-muted-foreground">
                  No {isForward ? 'listings' : 'requirements'} added yet.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-md border border-border">
                <div className="grid grid-cols-[24px_minmax(0,1fr)_92px_28px] items-center gap-2 border-b border-border bg-muted/40 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <span>#</span>
                  <span>{isForward ? 'Listing' : 'Requirement'}</span>
                  <span>Quantity</span>
                  <span />
                </div>
                <div className="divide-y divide-border/60">
                  {form.items.map((item, index) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-[24px_minmax(0,1fr)_92px_28px] items-center gap-2 px-3 py-2"
                    >
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setViewListingId(item.id)}
                          className="block max-w-full truncate text-left text-xs font-medium text-foreground hover:text-primary hover:underline"
                        >
                          {item.name}
                        </button>
                        <p className="truncate text-[10px] text-muted-foreground">
                          {item.availableQuantity !== undefined
                            ? `${item.availableQuantity} available in stock`
                            : (item.description ?? 'Selected listing')}
                        </p>
                      </div>
                      <input
                        type="number"
                        min={1}
                        max={item.availableQuantity}
                        value={item.quantity}
                        onChange={(e) => setQuantity(item.id, e.target.value)}
                        className="h-7 w-full rounded border border-input bg-background px-1.5 text-xs tabular-nums outline-hidden focus:border-ring focus:ring-2 focus:ring-ring/30"
                        aria-label={`Quantity for ${item.name}`}
                      />
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {errors.items && <p className="text-[11px] text-destructive">{errors.items}</p>}
            {isSingle && form.items.length === 1 && (
              <p className="text-[11px] text-muted-foreground">
                Single Unit · {totalQuantity} × {form.items[0]!.name}
              </p>
            )}
            {!isSingle && form.items.length > 1 && (
              <button
                type="button"
                onClick={() => onChange({ items: [] })}
                className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-3 w-3" />
                Clear all items
              </button>
            )}
          </div>
        </WizardRow>

        <WizardRow
          label={openingLabel}
          description={
            isForward
              ? 'Where bidding starts, for the whole unit. Bids go up from here.'
              : 'Where bidding starts, for the whole unit. Asks come down from here.'
          }
        >
          <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
            <div className="w-[200px]">
              <MoneyField
                id="openingPrice"
                value={form.openingPrice}
                currency={symbol}
                onChange={(value) => onChange({ openingPrice: value })}
                error={errors.openingPrice}
              />
            </div>
            <p className="flex min-h-9 items-center text-[11px] text-muted-foreground">
              {form.openingPrice
                ? `${formatMoney(form.openingPrice, form.currencyUnit)} for the whole unit`
                : 'Set the price the unit opens at.'}
            </p>
          </div>
        </WizardRow>

        <WizardRow
          label={reserveLabel}
          description={
            isForward
              ? 'The lowest price you will accept. Below it, nothing is sold.'
              : 'The highest price you will pay. Above it, nothing is awarded.'
          }
        >
          <div className="space-y-2.5">
            {/* The switch and the amount share one line. */}
            <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
              <label className="flex h-9 cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
                <Switch
                  checked={form.reserveEnabled}
                  onCheckedChange={(reserveEnabled) => onChange({ reserveEnabled })}
                />
                {form.reserveEnabled
                  ? isForward
                    ? 'Reserve price on'
                    : 'Maximum price on'
                  : isForward
                    ? 'No reserve price'
                    : 'No maximum price'}
              </label>
              {form.reserveEnabled && (
                <div className="w-[200px]">
                  <MoneyField
                    value={form.reserveAmount}
                    currency={symbol}
                    onChange={(value) => onChange({ reserveAmount: value })}
                    error={errors.reserveAmount}
                  />
                </div>
              )}
              {form.reserveEnabled && (
                <p className="flex min-h-9 items-center text-[11px] text-muted-foreground">
                  {form.reserveAmount
                    ? `${formatMoney(form.reserveAmount, form.currencyUnit)}, ${
                        form.reserveVisibility === 'HIDDEN'
                          ? `${who} do not see it`
                          : form.reserveVisibility === 'SHOWN'
                            ? `${who} see the amount`
                            : `${who} see it once it is met`
                      }`
                    : 'Add the amount you want to protect.'}
                </p>
              )}
            </div>
            {form.reserveEnabled && (
              <>
                <div className="space-y-1.5">
                  <p className={subLabelClass}>Who sees the reserve</p>
                  <ChoiceCardGroup<BasicsState['reserveVisibility']>
                    label="Who sees the reserve"
                    columns={3}
                    value={form.reserveVisibility}
                    onChange={(reserveVisibility) => onChange({ reserveVisibility })}
                    options={[
                      { value: 'HIDDEN', title: 'Hidden', description: `${Who} do not see it.` },
                      { value: 'SHOWN', title: 'Shown', description: `${Who} see the amount.` },
                      {
                        value: 'MET_ONLY',
                        title: 'Shown once met',
                        description: `${Who} see it only after ${isForward ? 'a bid' : 'an ask'} reaches it.`,
                      },
                    ]}
                  />
                </div>
              </>
            )}
          </div>
        </WizardRow>
      </WizardSection>

      <ListingViewDialog listingId={viewListingId} onClose={() => setViewListingId(null)} />
    </div>
  );
}
