'use client';

import { ArrowLeft, Check, Loader2, Rocket } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
} from '@oxneer/ui';

import { useAuctionSetupIfCreated, useAuctionWizard } from '../../../_context';
import { SetupReview } from '../review/SetupReview';
import { MutedNote } from '../ui/wizard-ui';

/**
 * "Review and publish": the setup as the platform's summary says it, screen by screen, and the
 * way to publish. The publishing below is still the old wizard's; T20-22 replaces it.
 */
export function Step6Review() {
  const { state, progress, published, isPrivate, busy, errors, goToStep, publish } =
    useAuctionWizard();
  const setup = useAuctionSetupIfCreated();
  const publishing = busy === 'publish';
  const ready = progress.ready;

  return (
    <div className="space-y-4">
      {errors.general && (
        <p
          role="alert"
          className="rounded-none border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {errors.general}
        </p>
      )}

      {setup ? (
        <SetupReview onOpenScreen={goToStep} />
      ) : (
        <MutedNote>
          There is nothing to review yet: the auction is created with its basics and unit.
        </MutedNote>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <Button
          type="button"
          variant="outline"
          onClick={() => goToStep(5)}
          disabled={publishing}
          className="gap-2"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back: Award
        </Button>
        <div className="flex flex-col items-end gap-1">
          <span className="text-[11px] text-muted-foreground">
            {published
              ? 'The rules are locked.'
              : ready
                ? `Publishing locks the rules as version 1${isPrivate ? '. Then you invite people.' : '.'}`
                : 'Finish the checklist to publish.'}
          </span>
          {/* Publishing can't be undone, so it asks once before locking the rules. */}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" disabled={publishing || published || !ready} className="gap-2">
                {publishing ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : published ? (
                  <Check className="h-4 w-4" aria-hidden />
                ) : (
                  <Rocket className="h-4 w-4" aria-hidden />
                )}
                {published ? 'Published' : publishing ? 'Publishing…' : 'Publish auction'}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Publish {state.basics.title.trim() || 'this auction'}?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  The rules are locked as version 1, so everyone takes part on the same terms. You
                  won&apos;t be able to change the basics, offer rules, schedule, participation or
                  award after this.
                  {isPrivate ? ' Next, you invite the people who can take part.' : ''}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep reviewing</AlertDialogCancel>
                <AlertDialogAction onClick={() => void publish()}>
                  Publish and lock
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </div>
  );
}
