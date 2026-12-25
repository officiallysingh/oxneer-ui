'use client';

import { useId } from 'react';
import { Skeleton } from '@oxneer/ui';

import { TextAction } from '@/components/common/admin/TextAction';

import { useAuctionSetupIfCreated, type AuctionSetup } from '../../../_context';
import { reviewScreensOf, type ReviewScreen } from '../../../_lib/wizard/review';
import { AuctionFacts } from './AuctionFacts';

/** One screen of the setup: its name and what the platform's summary says of it. */
function ScreenLines({ screen }: { screen: ReviewScreen }) {
  const titleId = useId();
  return (
    <div role="group" aria-labelledby={titleId} className="space-y-1.5">
      <p
        id={titleId}
        className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
      >
        {screen.title}
      </p>
      {screen.points.length === 0 ? (
        <p className="text-[11px] leading-snug text-muted-foreground">Nothing set yet</p>
      ) : (
        <ul className="space-y-1">
          {screen.points.map((point) => (
            <li key={point.key} className="text-[11px] leading-snug text-foreground">
              {point.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SummaryLines({ setup }: { setup: AuctionSetup | null }) {
  if (!setup) {
    return (
      <p className="text-[11px] leading-snug text-muted-foreground">
        Appears once Basics and unit is saved.
      </p>
    );
  }
  if (setup.summary) {
    return reviewScreensOf(setup.summary).map((screen) => (
      <ScreenLines key={screen.screen} screen={screen} />
    ));
  }
  if (setup.summaryFailed) {
    return (
      <p role="alert" className="text-[11px] leading-snug text-muted-foreground">
        The summary could not be read.{' '}
        <TextAction onClick={setup.readSummaryAgain}>Try again</TextAction>
      </p>
    );
  }
  return (
    <div role="status" aria-label="Reading the summary" className="space-y-2">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-3/4" />
    </div>
  );
}

/**
 * The setup at a glance beside the screens: of each screen the sentences of the platform's
 * setup summary, read again after every save, and the auction's facts as icons beside the
 * title. Nothing here is worked out from what is typed.
 */
export function WizardSummary() {
  const setup = useAuctionSetupIfCreated();
  return (
    <div data-slot="wizard-summary" className="rounded-none border border-border bg-card">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-1.5">
        <p className="text-xs font-semibold text-foreground">Summary</p>
        {setup && <AuctionFacts auction={setup.auction} />}
      </div>
      <div className="space-y-3 px-3 py-3">
        <SummaryLines setup={setup} />
      </div>
    </div>
  );
}
