'use client';

import { useAuctionSetup, useAwardScreen } from '../../../_context';
import { awardRowId } from '../../../_hooks/useAwardForm';
import { heldKindsOf } from '../../../_lib/wizard/workflow-steps';
import { WizardRow, WizardSection } from '../ui/wizard-ui';
import { SavedSteps } from '../workflow-steps/SavedSteps';
import { StepDrafts } from '../workflow-steps/StepDrafts';

const PHASE = 'POST_AUCTION';

/**
 * The winner's steps: drafts of the form until the first save, afterwards the steps the
 * auction has saved.
 */
export function WinnerSteps({ asSaved }: { asSaved: boolean }) {
  const setup = useAuctionSetup();
  const { form, values, change, savedSteps, setStepIsOpen } = useAwardScreen();
  const problem = form.formState.errors.steps?.message ?? null;
  const heldKinds = heldKindsOf(setup.auction);

  return (
    <WizardSection
      title="Steps after the award"
      hint="The platform places them: forms, bank details, then payments by due time."
    >
      <WizardRow
        id={awardRowId('steps')}
        label="Steps"
        description="What the winner completes after the award."
      >
        {asSaved ? (
          <SavedSteps
            steps={savedSteps}
            phase={PHASE}
            heldKinds={heldKinds}
            // A saved step of the winner is changed on its own from T20-19c on.
            canChange={false}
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
