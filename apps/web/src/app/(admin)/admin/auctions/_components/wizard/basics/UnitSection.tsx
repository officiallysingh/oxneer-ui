'use client';

import { Switch } from '@oxneer/ui';

import { useAuctionSetupIfCreated } from '../../../_context';
import { useAuctionLookups } from '../../../_hooks/useAuctionLookups';
import { formatMoney } from '../../../_lib/wizard/summary';
import type { BasicsState } from '../../../_lib/wizard/types';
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
import { UnitItems } from './UnitItems';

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
  const isForward = form.direction === 'FORWARD';
  const isSingle = form.unitType === 'SINGLE_UNIT';
  // The kind of unit is chosen when the auction is created: an update never changes it.
  const typeIsFixed = useAuctionSetupIfCreated() !== null;
  const { currencies } = useAuctionLookups(form.currencyUnit);
  // Until the currencies are read, amounts show the currency's code.
  const symbol =
    currencies.find((option) => option.value === form.currencyUnit)?.symbol || form.currencyUnit;
  const openingLabel = isForward ? 'Opening price' : 'Starting price';
  const reserveLabel = isForward ? 'Reserve price' : 'Maximum price';
  const who = isForward ? 'bidders' : 'suppliers';
  const Who = isForward ? 'Bidders' : 'Suppliers';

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
          description="Single units and bundles are atomic: one price, one winner, no partial awards."
        >
          <ModelChoiceGroup
            list="unitTypes"
            label="Unit type"
            value={form.unitType}
            disabled={typeIsFixed}
            onChange={(next) => {
              const unitType = next as BasicsState['unitType'];
              // A single unit holds one listing.
              onChange(
                unitType === 'SINGLE_UNIT'
                  ? { unitType, items: form.items.slice(0, 1) }
                  : { unitType },
              );
            }}
          />
          {typeIsFixed && (
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              The unit type is chosen when the auction is created. To offer{' '}
              {isSingle ? 'a bundle' : 'a single unit'} instead, delete this draft and create a new
              auction.
            </p>
          )}
          {errors.unitType && (
            <p role="alert" className="mt-1.5 text-[11px] text-destructive">
              {errors.unitType}
            </p>
          )}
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
              maxLength={255}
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
              ? 'Pick listings from your catalogue. Their quantities are reserved from stock when you save, so the same stock is never offered twice.'
              : 'Pick the listings that describe what you need. Their quantities are reserved from stock when you save, as in a sale.'
          }
        >
          <UnitItems
            items={form.items}
            single={isSingle}
            onChange={(items) => onChange({ items })}
            onFirstPick={(name) => {
              if (!form.unitName.trim()) onChange({ unitName: name });
            }}
            error={errors.items}
          />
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
    </>
  );
}
