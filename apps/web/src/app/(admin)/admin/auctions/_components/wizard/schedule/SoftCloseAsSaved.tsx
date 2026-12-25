'use client';

import { useAuctionSetup, useScheduleScreen } from '../../../_context';
import { scheduleRowId } from '../../../_hooks/useScheduleForm';
import { softCloseSummary } from '../../../_lib/wizard/schedule';
import { WizardRow, WizardSection } from '../ui/wizard-ui';
import { TimeOnBothClocks } from './TimeOnBothClocks';

/**
 * The soft close of a set schedule, as it is saved. From the first save on it is a policy of
 * its own and no part of a reschedule.
 */
export function SoftCloseAsSaved() {
  const setup = useAuctionSetup();
  const { savedSoftClose, zone } = useScheduleScreen();
  const latestClose = setup.auction.latestPossibleClose;

  return (
    <WizardSection title="Soft close">
      <WizardRow
        id={scheduleRowId('softClose')}
        label="Soft close"
        description="Whether an offer near the end extends the auction."
      >
        {savedSoftClose ? (
          <div className="space-y-1">
            <p className="text-xs leading-snug text-foreground">
              {softCloseSummary(savedSoftClose)}
            </p>
            {latestClose && (
              <TimeOnBothClocks
                lead="At the latest the auction closes"
                instant={new Date(latestClose)}
                zone={zone}
              />
            )}
          </div>
        ) : (
          <p className="text-xs leading-snug text-muted-foreground">
            No soft close: offers in the last moments do not extend the auction.
          </p>
        )}
      </WizardRow>
    </WizardSection>
  );
}
