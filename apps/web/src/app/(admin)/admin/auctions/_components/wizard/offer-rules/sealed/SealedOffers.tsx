'use client';

import { useWatch } from 'react-hook-form';

import { useAuctionSetup, useOfferRulesScreen } from '../../../../_context';
import { offerRulesRowId } from '../../../../_hooks/useOfferRulesForm';
import { directionOfAuction } from '../../../../_lib/wizard/clock';
import { sealedOffersSummary, type SealedOfferValues } from '../../../../_lib/wizard/sealed';
import { MutedNote, WizardRow, WizardSection } from '../../ui/wizard-ui';
import { SealedOfferFields } from './SealedOfferFields';

/**
 * The sealed offer policy before the first save: a part of the screen's one form, set together
 * with the protocol. A sealed auction takes it in place of price rules.
 */
export function SealedOffers() {
  const setup = useAuctionSetup();
  const { form } = useOfferRulesScreen();
  const { control, formState } = form;
  const revisions = useWatch({ control, name: 'revisions' });
  const improvingOnly = useWatch({ control, name: 'improvingOnly' });
  const direction = directionOfAuction(setup.auction);
  const problem = formState.errors.revisions?.message;

  function change(values: Partial<SealedOfferValues>) {
    form.clearErrors('revisions');
    for (const [name, value] of Object.entries(values)) {
      form.setValue(name as keyof SealedOfferValues, value, { shouldDirty: true });
    }
  }

  return (
    <WizardSection
      title="Sealed offers"
      hint="Each participant makes one hidden offer; all are opened together at the close."
    >
      <WizardRow
        id={offerRulesRowId('revisions')}
        label="Replacing an offer"
        description="How often a participant may replace their sealed offer, and by what."
      >
        <SealedOfferFields
          values={{ revisions, improvingOnly }}
          direction={direction}
          onChange={change}
        />
        <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
          {sealedOffersSummary({ revisions, improvingOnly }, direction)}
        </p>
        {problem && (
          <p role="alert" className="mt-1.5 text-[11px] text-destructive">
            {problem}
          </p>
        )}
        <MutedNote>
          Sealed offers can be equal, so a sealed auction needs a way to break a tie: it is chosen
          on the Award screen.
        </MutedNote>
      </WizardRow>
    </WizardSection>
  );
}
