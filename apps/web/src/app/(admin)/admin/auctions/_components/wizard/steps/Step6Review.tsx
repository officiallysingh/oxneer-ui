'use client';

import { ArrowLeft } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { useAuctionSetupIfCreated, useAuctionWizard } from '../../../_context';
import { PublishFromReview } from '../review/PublishFromReview';
import { SetupReview } from '../review/SetupReview';
import { MutedNote } from '../ui/wizard-ui';

/**
 * "Review and publish" (brief B6): the setup as the platform's summary says it, screen by
 * screen, and the way to publish it.
 */
export function Step6Review() {
  const { goToStep } = useAuctionWizard();
  const setup = useAuctionSetupIfCreated();

  return (
    <div className="space-y-4">
      {setup ? (
        <SetupReview onOpenScreen={goToStep} />
      ) : (
        <MutedNote>
          There is nothing to review yet: the auction is created with its basics and unit.
        </MutedNote>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <Button type="button" variant="outline" onClick={() => goToStep(5)} className="gap-2">
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back: Award
        </Button>
        {setup && <PublishFromReview />}
      </div>
    </div>
  );
}
