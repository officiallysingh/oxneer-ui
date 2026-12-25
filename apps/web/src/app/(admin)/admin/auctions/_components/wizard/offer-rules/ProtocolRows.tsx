'use client';

import type { AuctionMechanismName } from '@oxneer/api';
import { Controller, useWatch } from 'react-hook-form';

import { useOfferRulesScreen } from '../../../_context';
import { offerRulesRowId } from '../../../_hooks/useOfferRulesForm';
import { useChoices } from '../../../_hooks/useChoices';
import { showsOthers } from '../../../_lib/wizard/offer-rules';
import { ModelChoiceGroup } from '../ui/ModelChoiceGroup';
import { ClockFormatRows } from './clock/ClockFormatRows';
import {
  ChoiceCardGroup,
  MutedNote,
  WizardRow,
  WizardSection,
  type ChoiceCardOption,
} from '../ui/wizard-ui';

/**
 * The mechanisms. The backend has no model list of them (BF-20-14); the sentences are the ones it
 * reads a saved protocol back with.
 */
const MECHANISM_CARDS: ChoiceCardOption<AuctionMechanismName>[] = [
  { value: 'OPEN', title: 'Open', description: 'Open offers, each beating the standing price' },
  {
    value: 'SEALED',
    title: 'Sealed',
    description: 'Hidden offers by a deadline, opened together at auction end',
  },
  {
    value: 'CLOCKED',
    title: 'Clocked',
    description: 'A clock moves the price; participants accept it or stay in',
  },
];

function Problem({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1.5 text-[11px] text-destructive">
      {message}
    </p>
  );
}

/**
 * The protocol: the mechanism, what participants see of the offers and, with full offers, how
 * they see each other. Before the first save it is a part of the one form; afterwards it is
 * changed as one block.
 */
export function ProtocolRows() {
  const { form } = useOfferRulesScreen();
  const { control, formState } = form;
  const { errors } = formState;
  const mechanism = useWatch({ control, name: 'mechanism' });
  const offerVisibility = useWatch({ control, name: 'offerVisibility' });
  const offerVisibilities = useChoices('offerVisibilities');
  // "Price", as the card above says it: the list's own words are a whole sentence.
  const chosenOfferVisibility = offerVisibility.charAt(0) + offerVisibility.slice(1).toLowerCase();

  return (
    <WizardSection
      title="How offers are made"
      hint="The mechanism, and what participants see of the offers and of each other."
    >
      <WizardRow
        id={offerRulesRowId('mechanism')}
        label="Mechanism"
        description="How prices are made."
      >
        <Controller
          control={control}
          name="mechanism"
          render={({ field }) => (
            <ChoiceCardGroup
              label="Mechanism"
              value={field.value}
              onChange={field.onChange}
              options={MECHANISM_CARDS}
            />
          )}
        />
        <Problem message={errors.mechanism?.message} />
      </WizardRow>

      {mechanism === 'CLOCKED' && <ClockFormatRows />}

      <WizardRow
        id={offerRulesRowId('offerVisibility')}
        label="Offer visibility"
        description="What a participant sees of the other offers."
      >
        <Controller
          control={control}
          name="offerVisibility"
          render={({ field }) => (
            <ModelChoiceGroup
              list="offerVisibilities"
              label="Offer visibility"
              sentences
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
        {mechanism !== 'OPEN' && (
          <MutedNote>
            While the round runs, a {mechanism === 'SEALED' ? 'sealed' : 'clocked'} auction shows
            nothing of the others, whatever is chosen here. The choice counts for what is shown
            afterwards.
          </MutedNote>
        )}
        <Problem message={errors.offerVisibility?.message} />
      </WizardRow>

      <WizardRow
        id={offerRulesRowId('participantVisibility')}
        label="How the others are shown"
        description="Who made an offer, as the other participants see it."
      >
        {showsOthers(offerVisibility) ? (
          <Controller
            control={control}
            name="participantVisibility"
            render={({ field }) => (
              <ModelChoiceGroup
                list="participantVisibilities"
                label="How the others are shown"
                columns={3}
                sentences
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        ) : (
          <MutedNote>
            Nobody is shown to anybody. Only full offers ever show the other participants, so with “
            {offerVisibilities.choices.length > 0 ? chosenOfferVisibility : offerVisibility}” there
            is nothing to choose here.
          </MutedNote>
        )}
        <Problem message={errors.participantVisibility?.message} />
      </WizardRow>
    </WizardSection>
  );
}
