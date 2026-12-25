'use client';

import type { ReactNode } from 'react';

import {
  InviteAuctionProvider,
  OfferRulesFormProvider,
  useAuctionSetupIfCreated,
  useAuctionWizard,
} from '../../_context';
import { isSetupStep } from '../../_lib/wizard/steps';
import { endTimeFor, latestCloseFor, windowSummary } from '../../_lib/wizard/summary';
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

/** Steps 1–5 are plain form editors: they get their slice of state and a patch
 *  function, so they stay reusable and easy to test. This adapter is the only
 *  place that maps wizard context onto their props. */
function SetupStep() {
  const wizard = useAuctionWizard();
  const { step, state, errors, auctionId } = wizard;
  const { basics, offer, schedule } = state;

  switch (step) {
    case 1:
      return <Step1BasicsUnit form={basics} onChange={wizard.patchBasics} errors={errors} />;
    case 2:
      // Its form lives on a created auction (`ScreensWithOwnForms`).
      return !auctionId ? null : (
        <Step2OfferRules
          schedule={schedule}
          direction={basics.direction}
          openingPrice={basics.openingPrice}
          currencyUnit={basics.currencyUnit}
        />
      );
    case 3:
      return (
        <Step3Schedule
          form={schedule}
          onChange={wizard.patchSchedule}
          mechanism={offer.mechanism}
          direction={basics.direction}
          timeZone={basics.timeZone}
          lastWindowLabel={
            offer.windows.length
              ? `${offer.windows.length} (${windowSummary(
                  offer.windows[offer.windows.length - 1]!,
                  basics.currencyUnit === 'INR' ? '₹' : basics.currencyUnit,
                )})`
              : undefined
          }
          errors={errors}
        />
      );
    case 4:
      return auctionId ? (
        <Step4Participation
          auctionId={auctionId}
          workflowDrafts={wizard.workflowDrafts}
          form={state.participation}
          onChange={wizard.patchParticipation}
          isPrivate={wizard.isPrivate}
          startTime={schedule.startTime}
          direction={basics.direction}
          currencyUnit={basics.currencyUnit}
          openingPrice={basics.openingPrice}
          onWorkflowCountChange={wizard.setWorkflowCount}
          onWorkflowIssuesChange={wizard.setWorkflowIssues}
        />
      ) : null;
    case 5:
      return auctionId ? (
        <Step5Award
          auctionId={auctionId}
          workflowDrafts={wizard.workflowDrafts}
          form={state.award}
          onChange={wizard.patchAward}
          direction={basics.direction}
          mechanism={offer.mechanism}
          offerVisibility={offer.offerVisibility}
          reserveEnabled={basics.reserveEnabled}
          reserveAmount={basics.reserveAmount}
          openingPrice={basics.openingPrice}
          currencyUnit={basics.currencyUnit}
          startTime={schedule.startTime}
          endTime={endTimeFor(schedule)}
          latestClose={latestCloseFor(schedule)}
          onGoToBasics={() => wizard.goToStep(1)}
          onPostWorkflowCountChange={wizard.setPostWorkflowCount}
          onWorkflowIssuesChange={wizard.setWorkflowIssues}
        />
      ) : null;
    default:
      return null;
  }
}

function InviteStep() {
  const wizard = useAuctionWizard();
  if (!wizard.auctionId) return null;
  return (
    <InviteAuctionProvider
      value={{
        auctionId: wizard.auctionId,
        isPublic: !wizard.isPrivate,
        published: wizard.published,
        readyToPublish: wizard.progress.ready,
        startTime: wizard.startTime,
        participation: wizard.state.participation,
        direction: wizard.state.basics.direction,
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
  return <OfferRulesFormProvider setup={setup}>{children}</OfferRulesFormProvider>;
}

/** The seven-step simple-auction wizard. Used as is by both the create and the
 *  edit route; they differ only in the provider's config. */
export function AuctionWizard() {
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
