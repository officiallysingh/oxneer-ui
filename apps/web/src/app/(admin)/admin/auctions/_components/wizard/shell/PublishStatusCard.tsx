'use client';

import { Button, cn } from '@oxneer/ui';
import { statusLabelOf } from '@/lib/auction/status';
import { useAuctionSetupIfCreated, useAuctionWizard, type AuctionSetup } from '../../../_context';
import { isByInvitation } from '../../../_lib/wizard/review';
import { missingCount, warningCount } from '../../../_lib/wizard/setupMarks';

const REVIEW_STEP = 6;
const INVITE_STEP = 7;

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

/** "Before you publish" in the sidebar: what still blocks publishing, or, once the setup is
 *  frozen, where invitations stand. */
export function PublishStatusCard() {
  const { step, inviteStats, goToStep } = useAuctionWizard();
  const setup = useAuctionSetupIfCreated();
  const isPrivate = setup ? isByInvitation(setup.auction) : false;
  const frozen = setup?.frozen ?? false;
  const goInvite = frozen && isPrivate;
  const target = goInvite ? INVITE_STEP : REVIEW_STEP;

  const title = setup && frozen ? statusLabelOf(setup.auction.status) : 'Before you publish';
  const invitations = `${inviteStats?.invited ?? 0} invited · ${inviteStats?.ready ?? 0} ready`;
  const readiness: Readiness = !setup
    ? { tone: 'text-muted-foreground', text: 'Save Basics and unit first' }
    : frozen
      ? { tone: 'text-muted-foreground', text: isPrivate ? invitations : 'Setup is frozen' }
      : readinessOf(setup);

  return (
    <div data-slot="publish-status" className="rounded-none border border-border bg-card px-3 py-3">
      <p className="text-xs font-semibold text-foreground">{title}</p>
      <p className={cn('mt-0.5 text-xs font-semibold leading-snug', readiness.tone)}>
        {readiness.text}
      </p>
      {/* On the screen it leads to, the button would lead nowhere. */}
      {step !== target && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-2 w-full"
          onClick={() => goToStep(target)}
        >
          {goInvite ? 'Invite participants' : 'Open review'}
        </Button>
      )}
    </div>
  );
}
