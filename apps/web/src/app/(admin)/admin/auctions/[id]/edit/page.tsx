'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';

import { ProblemState } from '@/components/common/admin/ProblemState';

import { AuctionSetupProvider } from '../../_context';
import { EditAuctionWizard } from '../../_components/wizard/EditAuctionWizard';
import { WizardSkeleton } from '../../_components/wizard/shell/WizardSkeleton';
import { auctionSetupQueries } from '../../_hooks/auctionSetupQueries';
import { requestedStep } from '../../_lib/wizard/steps';

const BACK_TO_AUCTIONS = { href: '/admin/auctions', label: 'Back to auctions' };

export default function EditAuctionPage() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const read = useQuery(auctionSetupQueries.auction(id));

  // The wizard stays once it is there: a later read that fails must not take away what was typed.
  if (!read.data) {
    if (read.isError) {
      return (
        <ProblemState
          problem={read.error}
          what="auction"
          onRetry={() => void read.refetch()}
          back={BACK_TO_AUCTIONS}
        />
      );
    }
    return <WizardSkeleton />;
  }

  return (
    // Keyed by id so moving between auctions starts from a clean wizard.
    <AuctionSetupProvider key={id} opened={read.data}>
      <EditAuctionWizard initialStep={requestedStep(searchParams.get('step'))} />
    </AuctionSetupProvider>
  );
}
