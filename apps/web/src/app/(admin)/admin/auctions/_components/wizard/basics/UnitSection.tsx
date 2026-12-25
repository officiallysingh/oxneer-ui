'use client';

import { useAuctionSetupIfCreated } from '../../../_context';
import { useAuctionLookups } from '../../../_hooks/useAuctionLookups';
import { withSubCategoriesOfNewListings } from '../../../_lib/wizard/subCategories';
import { formatMoney } from '../../../_lib/wizard/summary';
import type { BasicsState } from '../../../_lib/wizard/types';
import { ModelChoiceGroup } from '../ui/ModelChoiceGroup';
import { Field, MoneyField, WizardRow, WizardSection, inputClass } from '../ui/wizard-ui';
import { ReservePriceRow } from './ReservePriceRow';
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
  const setup = useAuctionSetupIfCreated();
  const typeIsFixed = setup !== null;
  const { currencies } = useAuctionLookups(form.currencyUnit);
  // Until the currencies are read, amounts show the currency's code.
  const symbol =
    currencies.find((option) => option.value === form.currencyUnit)?.symbol || form.currencyUnit;
  const openingLabel = isForward ? 'Opening price' : 'Starting price';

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
              The unit type is chosen when the auction is created.
              {/* Only a draft can still be deleted to start over. */}
              {!setup?.frozen &&
                ` To offer ${isSingle ? 'a bundle' : 'a single unit'} instead, delete this draft and create a new auction.`}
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
            onChange={(items) =>
              onChange(
                typeIsFixed
                  ? { items }
                  : // A new auction starts out listed under what its listings are filed under.
                    {
                      items,
                      subCategories: withSubCategoriesOfNewListings(
                        form.subCategories,
                        form.items,
                        items,
                      ),
                    },
              )
            }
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
                label={openingLabel}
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

        <ReservePriceRow
          form={form}
          onChange={onChange}
          error={errors.reserveAmount}
          currencySymbol={symbol}
        />
      </WizardSection>
    </>
  );
}
