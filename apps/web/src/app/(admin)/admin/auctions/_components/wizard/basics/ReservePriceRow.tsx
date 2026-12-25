'use client';

import { Switch } from '@oxneer/ui';

import { useAuctionSetupIfCreated } from '../../../_context';
import { takesNoReserve } from '../../../_lib/wizard/reserve';
import { formatMoney } from '../../../_lib/wizard/summary';
import type { BasicsState, ReserveVisibility } from '../../../_lib/wizard/types';
import { ChoiceCardGroup, MoneyField, WizardRow, subLabelClass } from '../ui/wizard-ui';

type ReserveOfForm = Pick<
  BasicsState,
  'direction' | 'currencyUnit' | 'reserveEnabled' | 'reserveAmount' | 'reserveVisibility'
>;

/** Who sees the reserve, said of bidders in a sale and of suppliers in a purchase. */
function seenBy(visibility: ReserveVisibility, who: string): string {
  if (visibility === 'HIDDEN') return `${who} do not see it`;
  if (visibility === 'SHOWN') return `${who} see the amount`;
  return `${who} see it once it is met`;
}

/**
 * The reserve price: the least the auctioneer accepts in a sale, the most they pay in a
 * purchase, typed as a price, and who sees it. It is optional, and a first acceptance clock
 * takes none.
 */
export function ReservePriceRow({
  form,
  onChange,
  error,
  currencySymbol,
}: {
  form: ReserveOfForm;
  onChange: (patch: Partial<BasicsState>) => void;
  error?: string;
  currencySymbol: string;
}) {
  const setup = useAuctionSetupIfCreated();
  const isForward = form.direction === 'FORWARD';
  const label = isForward ? 'Reserve price' : 'Maximum price';
  const who = isForward ? 'bidders' : 'suppliers';
  const Who = isForward ? 'Bidders' : 'Suppliers';
  const notTaken = takesNoReserve(setup?.auction.protocol);

  // One set before the clock was chosen stays in view, so it can be switched off.
  if (notTaken && !form.reserveEnabled) {
    return (
      <WizardRow label={label} description="Not offered for a first acceptance clock.">
        <p className="flex min-h-9 items-center text-xs text-muted-foreground">
          This auction runs a first acceptance clock: the first to accept the price wins, so there
          is no {isForward ? 'reserve' : 'maximum'} price to set.
        </p>
      </WizardRow>
    );
  }

  return (
    <WizardRow
      label={label}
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
            {form.reserveEnabled ? `${label} on` : `No ${label.toLowerCase()}`}
          </label>
          {form.reserveEnabled && (
            <div className="w-[200px]">
              <MoneyField
                id="reserveAmount"
                label={label}
                value={form.reserveAmount}
                currency={currencySymbol}
                onChange={(value) => onChange({ reserveAmount: value })}
                error={error}
              />
            </div>
          )}
          {form.reserveEnabled && (
            <p className="flex min-h-9 items-center text-[11px] text-muted-foreground">
              {form.reserveAmount
                ? `${formatMoney(form.reserveAmount, form.currencyUnit)}, ${seenBy(form.reserveVisibility, who)}`
                : 'Add the amount you want to protect.'}
            </p>
          )}
        </div>
        {notTaken && (
          <p className="text-xs text-warning">
            A first acceptance clock takes no {isForward ? 'reserve' : 'maximum'} price. Switch it
            off and save.
          </p>
        )}
        {form.reserveEnabled && (
          <div className="space-y-1.5">
            <p className={subLabelClass}>Who sees the reserve</p>
            <ChoiceCardGroup<ReserveVisibility>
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
        )}
      </div>
    </WizardRow>
  );
}
