'use client';

import { useMemo, type ReactNode } from 'react';
import type { Auction } from '@oxneer/api';
import type { AuctionVM, PolicyItemRQ } from '@oxneer/api/legacy';

import {
  AwardFormProvider,
  BasicsFormProvider,
  InviteAuctionProvider,
  OfferRulesFormProvider,
  ParticipationFormProvider,
  ScheduleFormProvider,
  useAuctionSetupIfCreated,
  useAuctionWizard,
  useBasicsScreen,
} from '../../_context';
import { mapAuctionToWizardState } from '../../_lib/wizard/editWizardMapping';
import { isForward } from '../../_lib/wizard/frame';
import { isByInvitation } from '../../_lib/wizard/review';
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
import { Step7Invite } from './steps/Step7Invite';

/**
 * The time track of the price rules and the invitation workspace still read the schedule and
 * the minimum of participants in the old wizard's shapes. They are worked out here, from the
 * auction as it is saved.
 */
function useOldShapesOf(auction: Auction | undefined) {
  return useMemo(() => {
    if (!auction) return null;
    const policies = (auction.policies ?? []) as unknown as PolicyItemRQ[];
    const mapped = mapAuctionToWizardState(auction as unknown as AuctionVM, policies);
    const { schedule, participation } = mapped.state;
    return { schedule, participation, startTime: schedule.startTime || mapped.startTime || '' };
  }, [auction]);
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

function InviteStep() {
  const wizard = useAuctionWizard();
  const setup = useAuctionSetupIfCreated();
  const saved = useOldShapesOf(setup?.auction);
  if (!setup || !saved) return null;
  return (
    <InviteAuctionProvider
      value={{
        auctionId: setup.auctionId,
        isPublic: !isByInvitation(setup.auction),
        published: setup.frozen,
        // Unknown until the setup summary is read.
        readyToPublish: setup.summary?.publishable ?? undefined,
        startTime: saved.startTime,
        participation: saved.participation,
        direction: isForward(setup.auction) ? 'FORWARD' : 'REVERSE',
      }}
    >
      <Step7Invite
        onChangeAccess={() => wizard.goToStep(1)}
        onBack={() => wizard.goToStep(6)}
        onFinish={wizard.finish}
        onStatsChange={wizard.setInviteStats}
      />
    </InviteAuctionProvider>
  );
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

/** The seven-step simple-auction wizard. The create and the edit route both render it; they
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
        ) : step === 6 ? (
          <Step6Review />
        ) : (
          <InviteStep />
        )}
        <StepFooter />
      </AuctionWizardShell>
    </ScreensWithOwnForms>
  );
}
