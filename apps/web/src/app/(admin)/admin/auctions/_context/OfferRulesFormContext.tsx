'use client';

import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { useFormState } from 'react-hook-form';

import { useOfferRulesForm, type OfferRulesForm } from '../_hooks/useOfferRulesForm';
import type { AuctionSetup } from '../_hooks/useAuctionSetup';
import { useAuctionWizard } from './AuctionWizardContext';

/** The place of the Offer rules screen among the wizard's steps. */
const OFFER_RULES_STEP = 2;

const OfferRulesFormContext = createContext<OfferRulesForm | null>(null);

/**
 * Holds the Offer rules screen's form for as long as the wizard is open, so that what is typed
 * there stays while another screen is looked at. It also tells the wizard how the screen is
 * saved and whether it holds something unsaved: the footer's "Save & continue" asks it.
 */
export function OfferRulesFormProvider({
  setup,
  children,
}: {
  setup: AuctionSetup;
  children: ReactNode;
}) {
  const offerRules = useOfferRulesForm(setup);
  const { registerScreen, setScreenUnsaved } = useAuctionWizard();
  const { isDirty } = useFormState({ control: offerRules.form.control });

  // The wizard keeps one way to save the screen; it always runs the latest.
  const save = useRef(offerRules.save);
  useEffect(() => {
    save.current = offerRules.save;
  });
  useEffect(() => {
    registerScreen(OFFER_RULES_STEP, { save: () => save.current() });
    return () => registerScreen(OFFER_RULES_STEP, null);
  }, [registerScreen]);

  useEffect(() => {
    setScreenUnsaved(OFFER_RULES_STEP, isDirty);
    return () => setScreenUnsaved(OFFER_RULES_STEP, false);
  }, [setScreenUnsaved, isDirty]);

  return <OfferRulesFormContext value={offerRules}>{children}</OfferRulesFormContext>;
}

/** The Offer rules screen's form, for the screen and its rows. */
export function useOfferRulesScreen(): OfferRulesForm {
  const offerRules = useContext(OfferRulesFormContext);
  if (!offerRules) {
    throw new Error('useOfferRulesScreen must be used inside OfferRulesFormProvider');
  }
  return offerRules;
}
