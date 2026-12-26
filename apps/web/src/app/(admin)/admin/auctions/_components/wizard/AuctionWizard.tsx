'use client';

import { useMemo, type ReactNode } from 'react';
import type { Auction } from '@oxneer/api';

import {
  AwardFormProvider,
  BasicsFormProvider,
  OfferRulesFormProvider,
  ParticipationFormProvider,
  ScheduleFormProvider,
  useAuctionSetupIfCreated,
  useAuctionWizard,
  useBasicsScreen,
} from '../../_context';
import { savedShapesOf } from '../../_lib/wizard/editWizardMapping';
import { isSetupStep } from '../../_lib/wizard/steps';
import type { BasicsState } from '../../_lib/wizard/types';
import { AuctionWizardShell } from './shell/AuctionWizardShell';
import { StepFooter } from './shell/StepFooter';
import { StepNotices } from './shell/StepNotices';
import { Step1BasicsUnit } from './steps/Step1BasicsUnit';
import { Step2OfferRules } from './steps/Step2OfferRules';
import { Step3Schedule } from './steps/Step3Schedule';
import { Step4Participation } from './steps/Step4Participation';
import { Step5Award } from './steps/Step5Award';
import { Step6Review } from './steps/Step6Review';

/**
 * The time track of the price rules still reads the schedule in the old wizard's shape. It is
 * worked out here, from the auction as it is saved.
 */
function useOldShapesOf(auction: Auction | undefined) {
  return useMemo(() => (auction ? savedShapesOf(auction) : null), [auction]);
}

/** The open setup screen. Basics is a plain form editor that gets its values and a patch
 *  function; the other four read their own forms, on an auction that is created. */
function SetupStep() {
  const { step } = useAuctionWizard();
  const setup = useAuctionSetupIfCreated();
  const saved = useOldShapesOf(setup?.auction);
  const { basics, patch, prefill, errors } = useBasicsScreen();

  switch (step) {
    case 1:
      return <Step1BasicsUnit form={basics} onChange={patch} onPrefill={prefill} errors={errors} />;
    case 2:
      // Its form lives on a created auction (`ScreensWithOwnForms`).
      return !setup || !saved ? null : (
        <Step2OfferRules
          schedule={saved.schedule}
          currencyUnit={setup.auction.settings?.currency ?? basics.currencyUnit}
        />
      );
    case 3:
      // Its form lives on a created auction too.
      return setup ? <Step3Schedule /> : null;
    case 4:
      // Its form lives on a created auction too.
      return setup ? <Step4Participation /> : null;
    case 5:
      // Its form lives on a created auction too.
      return setup ? <Step5Award /> : null;
    default:
      return null;
  }
}

/**
 * The rebuilt screens keep their own forms. They are held here, above the screens, so that what
 * is typed on one stays while another is looked at. A new auction has none: it is created by
 * the first save of Basics, and its setup goes on at the edit route.
 */
function ScreensWithOwnForms({ children }: { children: ReactNode }) {
  const setup = useAuctionSetupIfCreated();
  if (!setup) return children;
  return (
    <OfferRulesFormProvider setup={setup}>
      <ScheduleFormProvider setup={setup}>
        <ParticipationFormProvider setup={setup}>
          <AwardFormProvider setup={setup}>{children}</AwardFormProvider>
        </ParticipationFormProvider>
      </ScheduleFormProvider>
    </OfferRulesFormProvider>
  );
}

/** The six-step simple-auction wizard. The create and the edit route both render it; they
 *  differ in what the Basics form opens with and in whether the auction exists. */
export function AuctionWizard({
  basics,
  unit,
}: {
  /** What the Basics form opens with. */
  basics: BasicsState;
  /** The saved unit's type, where it is one the Basics screen cannot edit. */
  unit?: { rawType: string; supported: boolean };
}) {
  return (
    <BasicsFormProvider initial={basics} unit={unit}>
      <WizardScreens />
    </BasicsFormProvider>
  );
}

function WizardScreens() {
  const { step, locked } = useAuctionWizard();

  return (
    <ScreensWithOwnForms>
      <AuctionWizardShell>
        <StepNotices />
        {isSetupStep(step) ? (
          // A disabled fieldset turns every control inside read-only once published.
          <fieldset disabled={locked} className="m-0 min-w-0 space-y-4 border-0 p-0">
            <SetupStep />
          </fieldset>
        ) : (
          <Step6Review />
        )}
        <StepFooter />
      </AuctionWizardShell>
    </ScreensWithOwnForms>
  );
}
