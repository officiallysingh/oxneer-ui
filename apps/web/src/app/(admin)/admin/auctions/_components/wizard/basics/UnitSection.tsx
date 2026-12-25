'use client';

import { useMemo, useState } from 'react';
import { Package, Trash2 } from 'lucide-react';
import { Switch } from '@oxneer/ui';
import type { ListingSummaryVM } from '@oxneer/api/legacy';

import { ListingViewDialog } from '../../../../listings/_components/ListingViewDialog';
import { useAuctionLookups } from '../../../_hooks/useAuctionLookups';
import { formatMoney } from '../../../_lib/wizard/summary';
import type { BasicsState, SelectedListing } from '../../../_lib/wizard/types';
import { ModelChoiceGroup } from '../ui/ModelChoiceGroup';
import {
  ChoiceCardGroup,
  Field,
  MoneyField,
  WizardRow,
  WizardSection,
  inputClass,
  subLabelClass,
} from '../ui/wizard-ui';
import { ListingPicker } from './ListingPicker';

/** What is sold or bought: the unit, its listings, the opening price and the reserve. */
export function UnitSection({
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
  const { currencies } = useAuctionLookups(form.currencyUnit);
  // Until the currencies are read, amounts show the currency's code.
  const symbol =
    currencies.find((option) => option.value === form.currencyUnit)?.symbol || form.currencyUnit;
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
    <>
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
                    id="reserveAmount"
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
    </>
  );
}
