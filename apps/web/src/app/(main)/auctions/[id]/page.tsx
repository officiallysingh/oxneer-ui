'use client';

import { use } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import ErrorAlert from '@/components/common/admin/ErrorAlert';

import { AuctionActionPanel } from '../_components/AuctionActionPanel';
import { AuctionDocuments, AuctionFilesProblem } from '../_components/AuctionDocuments';
import { AuctionFacts } from '../_components/AuctionFacts';
import { AuctionGallery, AuctionGallerySkeleton } from '../_components/AuctionGallery';
import { AuctionHeader } from '../_components/AuctionHeader';
import { AuctionItems } from '../_components/AuctionItems';
import { AuctionPageSkeleton } from '../_components/AuctionPageSkeleton';
import { AuctionGone, AuctionProblem } from '../_components/AuctionUnavailable';
import { AuctionSteps } from '../_components/AuctionSteps';
import { StepDialog } from '../_components/steps/StepDialog';
import { useAuctionFiles } from '../_hooks/useAuctionFiles';
import { useAuctionPage } from '../_hooks/useAuctionPage';
import { useJoinAuction } from '../_hooks/useJoinAuction';
import { useSkipStep } from '../_hooks/useSkipStep';
import { useStepWork } from '../_hooks/useStepWork';
import { mediaOf } from '../_lib/auction-files';
import { entryOf, nextToDo } from '../_lib/step-checklist';

export default function PublicAuctionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const page = useAuctionPage(id);
  const files = useAuctionFiles(id, page.kind === 'SHOWN');
  const { join, isJoining } = useJoinAuction(id);
  const { skip, skippingStepId } = useSkipStep(id);
  const stepWork = useStepWork(id);

  if (page.kind === 'LOADING') return <AuctionPageSkeleton />;
  if (page.kind === 'GONE') {
    return <AuctionGone auctionId={id} wasShown={page.wasShown} isSignedIn={page.isSignedIn} />;
  }
  if (page.kind === 'PROBLEM') {
    return <AuctionProblem problem={page.problem} onRetry={page.readAgain} />;
  }

  const { auction, state, checklist } = page;
  const nextStepId = nextToDo(checklist)?.step.id ?? null;
  return (
    <>
      <div className="container mx-auto px-4 py-8 md:px-6 md:py-10">
        <Link
          href="/#auctions"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          All auctions
        </Link>

        {page.isStale && (
          <div className="mt-4">
            <ErrorAlert message="This auction could not be read again. This is what was read last." />
          </div>
        )}

        {/* One column on a narrow screen, the panel straight after the title; beside the rest on a wide one. */}
        <div className="mt-6 grid items-start gap-y-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-x-12">
          <div className="min-w-0 lg:col-start-1">
            <AuctionHeader auction={auction} />
          </div>
          <div className="min-w-0 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <AuctionActionPanel
              auction={auction}
              state={state}
              onJoin={join}
              isJoining={isJoining}
              onOpenSteps={nextStepId ? () => stepWork.open(nextStepId) : null}
            />
          </div>
          <div className="min-w-0 space-y-10 lg:col-start-1">
            {files.isLoading && <AuctionGallerySkeleton />}
            {files.problem !== null && <AuctionFilesProblem onRetry={files.readAgain} />}
            <AuctionGallery
              media={mediaOf(files.files)}
              place={files.place}
              subject={auction.title ?? 'This auction'}
            />
            <AuctionItems auction={auction} />
            <AuctionSteps
              auction={auction}
              checklist={checklist}
              state={state}
              onOpen={stepWork.open}
              onSkip={skip}
              skippingStepId={skippingStepId}
            />
            <AuctionFacts auction={auction} />
            <AuctionDocuments documents={files.files.documents} place={files.place} />
          </div>
        </div>
      </div>

      <StepDialog
        auction={auction}
        checklist={checklist}
        entry={entryOf(checklist, stepWork.openStepId)}
        files={files}
        onSend={stepWork.send}
        isSending={stepWork.isSending}
        problem={stepWork.problem}
        onOpenStep={stepWork.open}
        onClose={stepWork.close}
      />
    </>
  );
}
