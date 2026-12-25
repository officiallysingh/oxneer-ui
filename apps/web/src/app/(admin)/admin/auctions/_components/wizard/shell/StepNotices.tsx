'use client';

import { useState } from 'react';
import { AlertTriangle, Loader2, Lock, Users } from 'lucide-react';
import { Button } from '@oxneer/ui';
import { statusLabelOf } from '@/lib/auction/status';
import { useAuctionSetupIfCreated, useAuctionWizard, type AuctionSetup } from '../../../_context';
import { frozenNote } from '../../../_lib/wizard/setupMarks';
import { REVIEW_REASON_TEXT, isSetupStep, type WizardStepId } from '../../../_lib/wizard/steps';

/** Every setup screen is read-only from the publishing on, and says so with the way out. */
function FrozenNotice({ setup }: { setup: AuctionSetup }) {
  const { isPrivate, goToStep } = useAuctionWizard();
  return (
    <div
      role="status"
      data-slot="setup-frozen-notice"
      className="flex flex-wrap items-center gap-3 rounded-none border border-border bg-muted/50 px-3 py-2.5"
    >
      <Lock className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <p className="min-w-0 flex-1 text-xs leading-snug text-foreground">
        {frozenNote(setup.status, statusLabelOf(setup.auction.status))}
      </p>
      {isPrivate && (
        <Button type="button" size="sm" onClick={() => goToStep(7)}>
          Invite participants
        </Button>
      )}
    </div>
  );
}

/**
 * Someone else saved the setup since this wizard read it. Nothing is lost yet: the next save
 * would be refused, so the person may as well take the newer version now.
 */
function ChangedElsewhereNotice({ setup }: { setup: AuctionSetup }) {
  const [reloading, setReloading] = useState(false);
  const reload = async () => {
    setReloading(true);
    try {
      await setup.reload('keep');
    } finally {
      setReloading(false);
    }
  };

  return (
    <div
      role="status"
      data-slot="setup-changed-notice"
      className="flex flex-wrap items-center gap-3 rounded-none border border-warning/40 bg-warning/10 px-3 py-2.5"
    >
      <Users className="h-4 w-4 shrink-0 text-warning" aria-hidden />
      <p className="min-w-0 flex-1 text-xs leading-snug text-foreground">
        Someone else changed this auction. Reload to save on top of their change; what you typed
        stays.
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => void reload()}
        disabled={reloading}
      >
        {reloading && <Loader2 className="animate-spin" aria-hidden />}
        Reload
      </Button>
    </div>
  );
}

/** Banners above a setup step: the setup is frozen, it changed elsewhere, the step needs
 *  another look after an upstream change, or the unit is a legacy type. */
export function StepNotices() {
  const { step, reviewFlags, unitNotice, markReviewed } = useAuctionWizard();
  const setup = useAuctionSetupIfCreated();
  if (!isSetupStep(step)) return null;
  const frozen = setup?.frozen ?? false;
  const reason = reviewFlags[step as WizardStepId];

  return (
    <>
      {setup && frozen && <FrozenNotice setup={setup} />}
      {setup && !frozen && setup.changedElsewhere && <ChangedElsewhereNotice setup={setup} />}

      {!frozen && reason && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-3 rounded-none border border-warning/40 bg-warning/10 px-3 py-2.5"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-warning" aria-hidden />
          <p className="min-w-0 flex-1 text-xs leading-snug text-foreground">
            {REVIEW_REASON_TEXT[reason]}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => markReviewed(step)}>
            Mark as reviewed
          </Button>
        </div>
      )}

      {step === 1 && unitNotice && (
        <div className="rounded-none border border-warning/40 bg-warning/10 px-3 py-2 text-xs leading-relaxed text-foreground">
          This auction uses a <span className="font-semibold">{unitNotice}</span> unit. The simple
          editor keeps that unit type when saving; its listings still appear below.
        </div>
      )}
    </>
  );
}
