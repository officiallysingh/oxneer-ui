'use client';

import { useWatch } from 'react-hook-form';

import { useOfferRulesScreen } from '../../../_context';
import { useAuctionLookups } from '../../../_hooks/useAuctionLookups';
import { ClockRules } from '../offer-rules/clock/ClockRules';
import { OpenPriceRules, type PriceRulesSurroundings } from '../offer-rules/open/OpenPriceRules';
import { ProtocolRows } from '../offer-rules/ProtocolRows';
import { SavedPriceRules } from '../offer-rules/open/SavedPriceRules';
import { SavedSealedOffers } from '../offer-rules/sealed/SavedSealedOffers';
import { SealedOffers } from '../offer-rules/sealed/SealedOffers';

type Surroundings = Pick<PriceRulesSurroundings, 'schedule' | 'symbol'>;

/** Not set yet: the rules the chosen mechanism takes, a part of the one form. */
function RulesToSet({ schedule, symbol }: Surroundings) {
  const { form } = useOfferRulesScreen();
  const mechanism = useWatch({ control: form.control, name: 'mechanism' });

  if (mechanism === 'SEALED') return <SealedOffers />;
  if (mechanism === 'CLOCKED') return <ClockRules schedule={schedule} symbol={symbol} />;
  return <OpenPriceRules schedule={schedule} symbol={symbol} />;
}

/**
 * Set: what the auction holds, each thing changed on its own. A sealed auction holds a sealed
 * offer policy, an open and a clocked one price rules; what a change of the mechanism left
 * behind is shown too.
 */
function RulesAsSaved({ schedule, symbol }: Surroundings) {
  const { savedMechanism, savedRules, savedSealedOffers } = useOfferRulesScreen();
  const isSealed = savedMechanism === 'SEALED';

  return (
    <>
      {(!isSealed || savedRules.length > 0) && (
        <SavedPriceRules schedule={schedule} symbol={symbol} />
      )}
      {(isSealed || savedSealedOffers !== null) && <SavedSealedOffers />}
    </>
  );
}

/**
 * Setup screen 2: how offers are made and what participants see. Not set yet, it is one form that
 * one save sets: the protocol with the rules its mechanism takes. Once set, the protocol is
 * changed as a block and the rules are shown as they are saved.
 */
export function Step2OfferRules({
  schedule,
  currencyUnit,
}: Pick<PriceRulesSurroundings, 'schedule'> & { currencyUnit: string }) {
  const { isSet } = useOfferRulesScreen();
  const { currencies } = useAuctionLookups(currencyUnit);
  // Until the currencies are read, amounts show the currency's code.
  const symbol = currencies.find((option) => option.value === currencyUnit)?.symbol || currencyUnit;

  return (
    <div className="space-y-3">
      <ProtocolRows />
      {isSet ? (
        <RulesAsSaved schedule={schedule} symbol={symbol} />
      ) : (
        <RulesToSet schedule={schedule} symbol={symbol} />
      )}
    </div>
  );
}
