'use client';

import { useAuctionSetup, useParticipationScreen } from '../../../_context';
import { participationRowId } from '../../../_hooks/useParticipationForm';
import { heldKindsOf } from '../../../_lib/wizard/workflow-steps';
import { MinimumParticipantsToSet } from '../participation/MinimumParticipantsToSet';
import { ReminderLeads } from '../participation/ReminderLeads';
import { SavedMinimumParticipants } from '../participation/SavedMinimumParticipants';
import { WizardRow, WizardSection } from '../ui/wizard-ui';
import { SavedSteps } from '../workflow-steps/SavedSteps';
import { StepDrafts } from '../workflow-steps/StepDrafts';

const PHASE = 'PRE_AUCTION';

/**
 * The steps' part of the screen: drafts of the form until the first save, afterwards saved
 * steps, each changed on its own.
 */
function StepsBeforeAuction({ asSaved }: { asSaved: boolean }) {
  const setup = useAuctionSetup();
  const { form, values, change, savedSteps, stepsAreRead, setStepIsOpen } =
    useParticipationScreen();
  const problem = form.formState.errors.steps?.message ?? null;
  const heldKinds = heldKindsOf(setup.auction);

  return (
    <WizardSection
      title="Steps before the auction"
      hint="The platform places them: terms, forms, bank details, then payments by due time."
    >
      <WizardRow
        id={participationRowId('steps')}
        label="Steps"
        description="What each participant completes to take part."
      >
        {asSaved ? (
          <SavedSteps
            steps={savedSteps}
            phase={PHASE}
            heldKinds={heldKinds}
            canChange={!setup.frozen && stepsAreRead}
            problem={problem}
            onEditingChange={setStepIsOpen}
          />
        ) : (
          <StepDrafts
            steps={values.steps}
            phase={PHASE}
            heldElsewhere={heldKinds}
            problem={problem}
            onChange={(steps) => change({ steps })}
            onEditingChange={setStepIsOpen}
          />
        )}
      </WizardRow>
    </WizardSection>
  );
}

/**
 * Setup screen 4: everything before the auction. Nothing of it is required. While the phase
 * holds nothing, one save sends the minimum, the steps and the reminder leads together; once it
 * is set, the minimum and each step are saved things changed on their own, and a save changes
 * the reminder leads.
 */
export function Step4Participation() {
  const setup = useAuctionSetup();
  const { isSet } = useParticipationScreen();
  // A published auction is shown as it is saved, also where its phase holds nothing.
  const asSaved = isSet || setup.frozen;

  return (
    <div className="space-y-4">
      {asSaved ? <SavedMinimumParticipants /> : <MinimumParticipantsToSet />}
      <StepsBeforeAuction asSaved={asSaved} />
      <ReminderLeads />
    </div>
  );
}
