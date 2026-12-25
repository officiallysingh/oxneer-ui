'use client';

import { useAuctionSetup } from '../../../_context';
import { SECOND_PRICE_NOT_YET, winnerRuleWords } from '../../../_lib/wizard/award';
import { directionOfAuction } from '../../../_lib/wizard/clock';
import { MutedNote, WizardRow } from '../ui/wizard-ui';

/** Who wins and at which price: the platform's one rule, shown and not chosen. */
export function WinnerRule() {
  const { auction } = useAuctionSetup();

  return (
    <WizardRow label="Winner rule" description="Every auction has it. It is not chosen.">
      <div className="space-y-2">
        <p className="text-xs leading-snug text-foreground">
          {winnerRuleWords(directionOfAuction(auction))}
        </p>
        <MutedNote>{SECOND_PRICE_NOT_YET}</MutedNote>
      </div>
    </WizardRow>
  );
}
