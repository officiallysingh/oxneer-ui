'use client';

import type { ReactNode } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
  cn,
} from '@oxneer/ui';
import { Loader2, Send } from 'lucide-react';
import Link from 'next/link';

import { TextAction } from '@/components/common/admin/TextAction';

import { usePublishAuction, type AuctionToPublish } from '../../../_hooks/usePublishAuction';
import { auctionTitle } from '../../../_lib/auction-display';
import type { MissingOnScreen } from '../../../_lib/publish';
import { setupPath, type WizardStepId } from '../../../_lib/wizard/steps';
import { EntryCloseQuestion } from './EntryCloseQuestion';

// The app's stylesheet gives every link its parent's colour and no underline, outside any layer,
// so a colour utility on a link does nothing. Until that rule goes (track 20, shared change 2)
// the two are marked important here.
const LINK_CLASS = 'text-primary! underline!';
const REVIEW: WizardStepId = 6;

/** Where a way into the setup leads, and how it is opened inside the wizard. */
interface WayIntoSetup {
  auctionId: string;
  screen: WizardStepId;
  onOpenScreen?: (screen: WizardStepId) => void;
}

interface PublishDialogProps {
  auction: AuctionToPublish;
  /** Closes the dialog: after the publishing, or when the person leaves it. */
  onClose: () => void;
  /** Told once the auction is published: the setup wizard then reads it again. */
  onPublished?: () => void;
  /**
   * Opens a screen of the setup, where the dialog is shown inside the wizard: a link to the
   * wizard's own address would change nothing there. Without it the ways are links.
   */
  onOpenScreen?: (screen: WizardStepId) => void;
}

/**
 * Asks before an auction is published, from the list's row and from the review of its setup.
 * It reads the setup summary first: what is missing is shown with the way to its screen, and
 * where the rules leave it open the auctioneer says until when people can enter.
 */
export function PublishDialog({ auction, onClose, onPublished, onOpenScreen }: PublishDialogProps) {
  const publishing = usePublishAuction(auction, onClose, onPublished);
  const { summary, isPublishing } = publishing;
  const isBlocked = summary.isSuccess && !publishing.isPublishable;

  return (
    <Dialog open onOpenChange={(open) => !open && !isPublishing && onClose()}>
      <DialogContent
        data-slot="publish-dialog"
        className="flex max-h-[92vh] max-w-[520px] flex-col gap-0 p-0"
      >
        <DialogHeader className="px-6 pb-1 pt-5 text-left">
          <DialogTitle className="font-display text-xl">
            Publish “{auctionTitle(auction)}”?
          </DialogTitle>
          <DialogDescription>
            People can see it and enter from then on, and it starts by itself at its start time.
          </DialogDescription>
        </DialogHeader>

        <form
          id="publish-auction"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (publishing.canPublish) publishing.publish();
          }}
          className="flex flex-col gap-4 overflow-y-auto px-6 py-4"
        >
          {summary.isPending && <SummaryLoading />}
          {summary.isError && (
            <p
              role="alert"
              className="rounded-md bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
            >
              The setup of this auction could not be read.{' '}
              <TextAction onClick={() => void summary.refetch()}>Try again</TextAction>
            </p>
          )}
          {publishing.refusal && (
            <p
              role="alert"
              className="rounded-md bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
            >
              {publishing.refusal}
            </p>
          )}
          {isBlocked && (
            <Missing
              auctionId={auction.id}
              missing={publishing.missing}
              onOpenScreen={onOpenScreen}
            />
          )}
          {publishing.isPublishable && publishing.asksEntryClose && (
            <EntryCloseTypes publishing={publishing} />
          )}
          {publishing.isPublishable && (
            <p className="rounded-md bg-warning/15 px-3 py-2.5 text-sm">
              Once it is published, its setup can no longer be changed, and its listings can never
              be changed again.
            </p>
          )}
        </form>

        <DialogFooter className="gap-2 border-t border-border px-6 py-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={isPublishing}>
            Cancel
          </Button>
          {isBlocked ? (
            // Where the first thing is missing; the review when the summary names no screen.
            <OpenSetup
              auctionId={auction.id}
              screen={publishing.missing[0]?.screen ?? REVIEW}
              onOpenScreen={onOpenScreen}
            />
          ) : (
            <Button type="submit" form="publish-auction" disabled={!publishing.canPublish}>
              {isPublishing ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : (
                <Send aria-hidden />
              )}
              {isPublishing ? 'Publishing…' : 'Publish auction'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SummaryLoading() {
  return (
    <div role="status" aria-label="Reading the setup" className="space-y-2">
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}

/** The dialog's main way on while the auction cannot be published. */
function OpenSetup({ auctionId, screen, onOpenScreen }: WayIntoSetup) {
  if (onOpenScreen) {
    return (
      <Button type="button" onClick={() => onOpenScreen(screen)}>
        Open setup
      </Button>
    );
  }
  return (
    <Button asChild>
      <Link href={setupPath(auctionId, screen)} className="text-primary-foreground!">
        Open setup
      </Link>
    </Button>
  );
}

/** A way to one screen of the setup, in the text: a link from the list, a button inside the wizard. */
function ScreenLink({
  auctionId,
  screen,
  onOpenScreen,
  className,
  children,
}: WayIntoSetup & { className?: string; children: ReactNode }) {
  if (onOpenScreen) {
    return (
      <Button
        type="button"
        variant="link"
        className={cn('h-auto p-0', className, LINK_CLASS)}
        onClick={() => onOpenScreen(screen)}
      >
        {children}
      </Button>
    );
  }
  return (
    <Link href={setupPath(auctionId, screen)} className={cn(className, LINK_CLASS)}>
      {children}
    </Link>
  );
}

/** What the setup still lacks, each screen with the way to it. */
function Missing({
  auctionId,
  missing,
  onOpenScreen,
}: {
  auctionId: string;
  missing: MissingOnScreen[];
  onOpenScreen?: (screen: WizardStepId) => void;
}) {
  return (
    <div data-slot="publish-missing" className="space-y-3">
      <p className="text-sm font-medium">This auction can’t be published yet.</p>
      {missing.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Its setup is not complete.{' '}
          <ScreenLink auctionId={auctionId} screen={REVIEW} onOpenScreen={onOpenScreen}>
            Open the review
          </ScreenLink>
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          {missing.map(({ screen, name, findings }) => (
            <li key={screen} className="space-y-1 px-3 py-2.5">
              <ScreenLink
                auctionId={auctionId}
                screen={screen}
                onOpenScreen={onOpenScreen}
                className="text-sm font-medium"
              >
                {name}
              </ScreenLink>
              <ul className="list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
                {findings.map((finding) => (
                  <li key={finding}>{finding}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The question, once its three answers are read from the platform. */
function EntryCloseTypes({ publishing }: { publishing: ReturnType<typeof usePublishAuction> }) {
  const { entryCloseTypes } = publishing;

  if (entryCloseTypes.isPending) return <SummaryLoading />;
  if (entryCloseTypes.isError) {
    return (
      <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
        The choices could not be loaded.{' '}
        <TextAction onClick={() => void entryCloseTypes.refetch()}>Try again</TextAction>
      </p>
    );
  }
  return (
    <EntryCloseQuestion
      types={entryCloseTypes.data}
      answer={publishing.answer}
      onAnswer={publishing.answerWith}
      leadProblem={publishing.leadProblem}
      disabled={publishing.isPublishing}
    />
  );
}
