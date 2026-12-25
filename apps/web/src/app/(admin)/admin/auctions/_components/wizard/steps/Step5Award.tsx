'use client';

import { useAuctionSetup, useAwardScreen } from '../../../_context';
import { AwardConfirmation } from '../award/AwardConfirmation';
import { MissedDeadlineChoice } from '../award/MissedDeadlineChoice';
import { TieBreaking } from '../award/TieBreaking';
import { WinnerReminderLeads } from '../award/WinnerReminderLeads';
import { WinnerRule } from '../award/WinnerRule';
import { WinnerSteps } from '../award/WinnerSteps';
import { WizardSection } from '../ui/wizard-ui';

/**
 * Setup screen 5: everything after the close. Who wins is the platform's rule and is shown.
 * While the phase holds nothing, one save sends how a tie is broken, the award confirmation,
 * the winner's steps, the reminder leads and what a missed deadline does together; once it is
 * set, the policies and the steps are saved things, and a save changes the leads and that answer.
 */
export function Step5Award() {
  const setup = useAuctionSetup();
  const { isSet, asksMissedDeadline } = useAwardScreen();
  // A published auction is shown as it is saved, also where its phase holds nothing.
  const asSaved = isSet || setup.frozen;

  return (
    <div className="space-y-4">
      <WizardSection title="Winner" hint="Who wins, and whether you confirm the award.">
        <WinnerRule />
        <TieBreaking asSaved={asSaved} />
        <AwardConfirmation asSaved={asSaved} />
      </WizardSection>
      <WinnerSteps asSaved={asSaved} />
      <WinnerReminderLeads />
      {asksMissedDeadline && <MissedDeadlineChoice />}
    </div>
  );
}
