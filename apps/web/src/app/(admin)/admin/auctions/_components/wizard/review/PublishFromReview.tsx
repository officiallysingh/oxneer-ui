'use client';

import { useId, useState } from 'react';
import { Send } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { useAuctionSetup } from '../../../_context';
import { publishNoteOf } from '../../../_lib/wizard/review';
import { PublishDialog } from './PublishDialog';

/**
 * The way to publish from the review (brief B6): offered once the setup summary says the
 * auction can be published and nothing of it is on its way to the backend. The dialog asks
 * first, and with it what the platform wants answered. A published auction has none.
 */
export function PublishFromReview() {
  const setup = useAuctionSetup();
  const noteId = useId();
  const [asking, setAsking] = useState(false);

  if (setup.frozen) return null;

  const note = publishNoteOf(setup.summary, setup.auction);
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
        disabled={!isPublishable || changing}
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
          // The publishing raised the auction's version: the wizard reads it, and is frozen.
          onPublished={() => void setup.reload('keep')}
        />
      )}
    </div>
  );
}
