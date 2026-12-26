'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Send } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { useAuctionSetup, useAuctionWizard } from '../../../_context';
import { publishNoteOf, wayOnOf } from '../../../_lib/wizard/review';
import { STEP_LABELS } from '../../../_lib/wizard/steps';
import { PublishDialog } from './PublishDialog';

const NAMES = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });

/** What a screen still holds unsaved would not be in the published auction: it is saved first. */
function unsavedNoteOf(unsavedSteps: ReadonlySet<number>): string | null {
  if (unsavedSteps.size === 0) return null;
  const screens = [...unsavedSteps].sort().map((step) => STEP_LABELS[step] ?? `step ${step}`);
  return `Save what is not saved on ${NAMES.format(screens)} first: it would not be published.`;
}

/**
 * The way to publish from the review (brief B6): offered once the setup summary says the
 * auction can be published, nothing of it is on its way to the backend and no screen holds
 * something that is not saved. The dialog asks first, and with it what the platform wants
 * answered. A published auction has none.
 *
 * Publishing ends the setup, so it leads on to the auction's own page, where the auction is run:
 * for an auction by invitation with "Invite people" open, since nobody can enter it until then.
 */
export function PublishFromReview() {
  const router = useRouter();
  const setup = useAuctionSetup();
  const { unsavedSteps, goToStep } = useAuctionWizard();
  const noteId = useId();
  const [asking, setAsking] = useState(false);

  if (setup.frozen) return null;

  const unsavedNote = unsavedNoteOf(unsavedSteps);
  const note = unsavedNote ?? publishNoteOf(setup.summary, setup.auction);
  const isPublishable = setup.summary?.publishable === true;
  // A save or a file on its way changes the setup: the summary read before it no longer holds.
  const changing = setup.saving || setup.filesChanging;

  return (
    <div className="flex flex-col items-end gap-1">
      {note && (
        <span id={noteId} className="text-right text-[11px] text-muted-foreground">
          {note}
        </span>
      )}
      <Button
        type="button"
        disabled={!isPublishable || changing || unsavedNote !== null}
        aria-describedby={note ? noteId : undefined}
        onClick={() => setAsking(true)}
        className="gap-2"
      >
        <Send className="h-4 w-4" aria-hidden />
        Publish auction…
      </Button>
      {asking && (
        <PublishDialog
          auction={setup.auction}
          onClose={() => setAsking(false)}
          onPublished={() => router.push(wayOnOf(setup.auctionId, setup.auction).path)}
          onOpenScreen={(screen) => {
            setAsking(false);
            goToStep(screen);
          }}
        />
      )}
    </div>
  );
}
