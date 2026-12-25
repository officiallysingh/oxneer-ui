'use client';

import { useMemo } from 'react';
import type { AuctionVM, PolicyItemRQ } from '@oxneer/api/legacy';
import { AuctionWizardProvider, useAuctionSetup, type AuctionWizardConfig } from '../../_context';
import { mapAuctionToWizardState } from '../../_lib/wizard/editWizardMapping';
import type { WizardStepId } from '../../_lib/wizard/steps';
import { isPostStep } from '../../_lib/wizard/workflow';
import { AuctionWizard } from './AuctionWizard';

/**
 * The wizard of a saved auction. The screens still keep what is typed in the old wizard's
 * state, which is filled from the auction as the setup read it: once when it opens, and again
 * when the person reloads and discards what they typed.
 */
export function EditAuctionWizard({ initialStep }: { initialStep: WizardStepId }) {
  const setup = useAuctionSetup();
  const { auctionId, filledFrom } = setup;

  const config = useMemo<AuctionWizardConfig>(() => {
    // The old screens read the auction in the old client's types; each one's own task ends that.
    const policies = (filledFrom.policies ?? []) as unknown as PolicyItemRQ[];
    const workflow = (filledFrom.workflow ?? []) as unknown as Parameters<typeof isPostStep>[0][];
    const snapshot = mapAuctionToWizardState(filledFrom as unknown as AuctionVM, policies);
    return {
      mode: 'edit',
      auctionId,
      auctionType: snapshot.auctionType,
      initialState: snapshot.state,
      initialStep,
      savedPolicies: policies,
      workflowCounts: {
        pre: workflow.filter((step) => !isPostStep(step)).length,
        post: workflow.filter(isPostStep).length,
      },
      unit: {
        id: snapshot.unitId,
        rawType: snapshot.rawUnitType,
        supported: snapshot.unitSupported,
      },
      startTimeFallback: snapshot.startTime,
    };
    // The step only seeds the wizard; later URL changes don't reset it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auctionId, filledFrom]);

  return (
    // Keyed by the fill, so a discarding reload starts every screen from the saved values.
    <AuctionWizardProvider key={setup.fill} config={config}>
      <AuctionWizard />
    </AuctionWizardProvider>
  );
}
