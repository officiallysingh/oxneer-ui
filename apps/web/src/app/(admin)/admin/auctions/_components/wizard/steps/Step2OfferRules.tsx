'use client';

import { useWatch } from 'react-hook-form';

import { useOfferRulesScreen } from '../../../_context';
import { useAuctionLookups } from '../../../_hooks/useAuctionLookups';
import { OpenPriceRules, type PriceRulesSurroundings } from '../offer-rules/open/OpenPriceRules';
import { ProtocolRows } from '../offer-rules/ProtocolRows';
import { SavedPriceRules } from '../offer-rules/SavedPriceRules';
import { InfoNote } from '../ui/wizard-ui';

/**
 * Setup screen 2: how offers are made and what participants see. Not set yet, it is one form that
 * one save sets: the protocol with the rules its mechanism takes. Once set, the protocol is
 * changed as a block and the rules are shown as they are saved.
 */
export function Step2OfferRules({
  schedule,
  direction,
  openingPrice,
  currencyUnit,
}: Omit<PriceRulesSurroundings, 'symbol'>) {
  const { form, isSet } = useOfferRulesScreen();
  const mechanism = useWatch({ control: form.control, name: 'mechanism' });
  const { currencies } = useAuctionLookups(currencyUnit);
  // Until the currencies are read, amounts show the currency's code.
  const symbol = currencies.find((option) => option.value === currencyUnit)?.symbol || currencyUnit;

  return (
    <div className="space-y-3">
      <ProtocolRows />
      {isSet ? (
        <SavedPriceRules schedule={schedule} symbol={symbol} />
      ) : mechanism === 'OPEN' ? (
        <OpenPriceRules
          schedule={schedule}
          direction={direction}
          openingPrice={openingPrice}
          currencyUnit={currencyUnit}
          symbol={symbol}
        />
      ) : (
        <InfoNote>
          {mechanism === 'SEALED' ? 'Sealed' : 'Clocked'} auctions are not set up on this screen
          yet.
        </InfoNote>
      )}
    </div>
  );
}
