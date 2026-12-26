'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Button, cn } from '@oxneer/ui';
import { statusLabelOf } from '@/lib/auction/status';
import { useAuctionSetupIfCreated, useAuctionWizard, type AuctionSetup } from '../../../_context';
import { wayOnOf } from '../../../_lib/wizard/review';
import { missingCount, warningCount } from '../../../_lib/wizard/setupMarks';
import { REVIEW_STEP } from '../../../_lib/wizard/steps';

const count = (items: number, one: string, many: string) => `${items} ${items === 1 ? one : many}`;

interface Readiness {
  tone: string;
  text: string;
}

/** Whether the auction can be published, in the setup summary's word and with its counts. */
function readinessOf(setup: AuctionSetup): Readiness {
  if (setup.summaryFailed) return { tone: 'text-muted-foreground', text: 'Could not be read' };
  if (!setup.summary) return { tone: 'text-muted-foreground', text: 'Checking…' };

  if (setup.summary.publishable) {
    const warnings = warningCount(setup.summary);
    return warnings > 0
      ? {
          tone: 'text-warning',
          text: `Ready to publish · ${count(warnings, 'warning', 'warnings')}`,
        }
      : { tone: 'text-success', text: 'Ready to publish' };
  }

  const missing = missingCount(setup.summary);
  return {
    tone: 'text-destructive',
    text: missing > 0 ? `${count(missing, 'thing', 'things')} missing` : 'Not ready yet',
  };
}

/**
 * "Before you publish" in the sidebar: what still blocks publishing, with the way to the review.
 * Once the setup is frozen the auction goes on at its own page: the card leads there, and to the
 * invitations of an auction by invitation.
 */
export function PublishStatusCard() {
  const { step, goToStep } = useAuctionWizard();
  const setup = useAuctionSetupIfCreated();

  if (setup?.frozen) {
    const wayOn = wayOnOf(setup.auctionId, setup.auction);
    return (
      <StatusCard
        title={statusLabelOf(setup.auction.status)}
        readiness={{ tone: 'text-muted-foreground', text: 'Setup is frozen' }}
      >
        <Button variant="outline" size="sm" className="mt-2 w-full" asChild>
          <Link href={wayOn.path}>{wayOn.label}</Link>
        </Button>
      </StatusCard>
    );
  }

  const readiness: Readiness = setup
    ? readinessOf(setup)
    : { tone: 'text-muted-foreground', text: 'Save Basics and unit first' };

  return (
    <StatusCard title="Before you publish" readiness={readiness}>
      {/* On the review itself the button would lead nowhere. */}
      {step !== REVIEW_STEP && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-2 w-full"
          onClick={() => goToStep(REVIEW_STEP)}
        >
          Open review
        </Button>
      )}
    </StatusCard>
  );
}

function StatusCard({
  title,
  readiness,
  children,
}: {
  title: string;
  readiness: Readiness;
  children: ReactNode;
}) {
  return (
    <div data-slot="publish-status" className="rounded-none border border-border bg-card px-3 py-3">
      <p className="text-xs font-semibold text-foreground">{title}</p>
      <p className={cn('mt-0.5 text-xs font-semibold leading-snug', readiness.tone)}>
        {readiness.text}
      </p>
      {children}
    </div>
  );
}
