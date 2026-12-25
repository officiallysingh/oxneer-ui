'use client';

import { useParams, useSearchParams } from 'next/navigation';

import { ProblemState } from '@/components/common/admin/ProblemState';

import { AuctionSetupProvider } from '../../_context';
import { EditAuctionWizard } from '../../_components/wizard/EditAuctionWizard';
import { WizardSkeleton } from '../../_components/wizard/shell/WizardSkeleton';
import { useAuctionToSetUp } from '../../_hooks/useAuctionToSetUp';
import { requestedStep } from '../../_lib/wizard/steps';

const BACK_TO_AUCTIONS = { href: '/admin/auctions', label: 'Back to auctions' };

export default function EditAuctionPage() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { opened, problem, readAgain } = useAuctionToSetUp(id);

  if (!opened) {
    if (problem) {
      return (
        <ProblemState
          problem={problem}
          what="auction"
          onRetry={readAgain}
          back={BACK_TO_AUCTIONS}
        />
      );
    }
    return <WizardSkeleton />;
  }

  return (
    // Keyed by id so moving between auctions starts from a clean wizard.
    <AuctionSetupProvider key={id} opened={opened}>
      <EditAuctionWizard initialStep={requestedStep(searchParams.get('step'))} />
    </AuctionSetupProvider>
  );
}
