'use client';

import { ArrowRight } from 'lucide-react';
import { isApiProblem, type Auction, type OwnStepRequest } from '@oxneer/api';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@oxneer/ui';

import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { Pill } from '@/components/common/admin/Pill';
import { isRoutedProblem } from '@/lib/problem-routing';

import type { AuctionFilesRead } from '../../_hooks/useAuctionFiles';
import type { SendHow } from '../../_hooks/useStepWork';
import { nextToDo, type Checklist, type ChecklistStep } from '../../_lib/step-checklist';
import { kindInWords, STATE_IN_WORDS } from '../../_lib/step-progress';
import { closedInWords } from '../../_lib/step-words';
import { DoneByAuctioneer, DueTime, StepNote, WhyClosed } from './StepNotes';
import { AcceptTerms, TermsStep } from './TermsStep';

interface StepDialogProps {
  auction: Auction;
  checklist: Checklist;
  /** The step to show as the checklist has it now, or null while the dialog is closed. */
  entry: ChecklistStep | null;
  files: AuctionFilesRead;
  onSend: (step: OwnStepRequest, how: SendHow) => void;
  isSending: boolean;
  /** Why the backend refused the last send of this step. */
  problem: unknown;
  /** The person goes on to another step. */
  onOpenStep: (stepId: string) => void;
  onClose: () => void;
}

/**
 * One step of the checklist, opened: what it asks, how far the person is with it, and its work.
 * Everyone can open a step to read it; only someone who takes part can do something in it. The
 * step is read from the checklist on every read of the record, so the dialog follows what the
 * auctioneer does meanwhile, and what the person just sent.
 */
export function StepDialog({ entry, onClose, ...rest }: StepDialogProps) {
  return (
    <Dialog open={entry !== null} onOpenChange={(isOpen) => !isOpen && onClose()}>
      {entry && <OpenStep entry={entry} onClose={onClose} {...rest} />}
    </Dialog>
  );
}

type OpenStepProps = StepDialogProps & { entry: ChecklistStep };

function OpenStep(props: OpenStepProps) {
  const { auction, checklist, entry, problem, onOpenStep, onClose } = props;
  const { step, state } = entry;
  const zone = auction.settings.timeZone;
  const stateWords = state ? STATE_IN_WORDS[state] : null;
  const next = nextToDo(checklist);
  // Once this step asks nothing more of the person, the dialog leads to the one that does.
  const leadsOn = entry.work.how !== 'COMPLETE' && next !== null;

  return (
    <DialogContent
      data-slot="step-dialog"
      data-state-of-step={state ?? undefined}
      className="flex max-h-[90vh] max-w-2xl flex-col gap-0 overflow-hidden p-0"
    >
      <DialogHeader className="shrink-0 space-y-1 border-b border-border px-6 py-4 pr-12 text-left">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <DialogTitle className="text-base">{step.name}</DialogTitle>
          {stateWords && <Pill tone={stateWords.tone}>{stateWords.text}</Pill>}
        </div>
        <DialogDescription className="text-xs">
          {kindInWords(step)} · {step.mandatory ? 'Required' : 'Optional'}
        </DialogDescription>
        <DueTime entry={entry} zone={zone} />
      </DialogHeader>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
        {entry.rejectionReason && (
          <StepNote slot="step-rejection" tone="destructive">
            The auctioneer sent this step back: {entry.rejectionReason}
          </StepNote>
        )}
        <DoneByAuctioneer entry={entry} zone={zone} />
        <StepBody {...props} />
        <WhyNothingToDo entry={entry} zone={zone} />
        {problem !== null && problem !== undefined && !isRoutedProblem(problem) && (
          <div data-slot="step-problem" role="alert">
            <ErrorAlert message={problemInWords(problem)} />
          </div>
        )}
      </div>

      <DialogFooter className="shrink-0 gap-2 border-t border-border px-6 py-4">
        <Button variant="outline" onClick={onClose}>
          Back to the auction
        </Button>
        <StepAction {...props} />
        {leadsOn && next.step.id && (
          <Button onClick={() => onOpenStep(next.step.id!)}>
            <span className="max-w-56 truncate">Next: {next.step.name}</span>
            <ArrowRight aria-hidden />
          </Button>
        )}
      </DialogFooter>
    </DialogContent>
  );
}

function problemInWords(problem: unknown): string {
  return isApiProblem(problem) ? problem.detail : 'Something went wrong. Try again.';
}

/** What a step shows and asks, by its kind. */
function StepBody({ auction, entry, files }: OpenStepProps) {
  switch (entry.kind) {
    case 'TNC_FORM_STEP':
      return (
        <TermsStep
          entry={entry}
          documents={files.files.documents}
          place={files.place}
          zone={auction.settings.timeZone}
        />
      );
    default:
      // The form, the bank details and the payment follow (T40-09 to T40-11). A kind this page
      // does not know stays here for good.
      return (
        <p data-slot="step-not-here" className="text-sm text-muted-foreground">
          This step can’t be done on this page yet.
        </p>
      );
  }
}

/**
 * The button that sends the step, by its kind, while the step can be sent. It stands in the
 * dialog's foot, which does not scroll away under a long step.
 */
function StepAction({ entry, onSend, isSending }: OpenStepProps) {
  const { step, kind, work } = entry;
  if (!step.id) return null;
  const stepId = step.id;

  switch (kind) {
    case 'TNC_FORM_STEP':
      // Accepted terms cannot be changed: they are only ever sent once.
      if (work.how !== 'COMPLETE') return null;
      return (
        <AcceptTerms
          onAccept={() => onSend({ id: stepId, type: kind }, 'COMPLETE')}
          isSending={isSending}
        />
      );
    default:
      return null;
  }
}

/** Why the step is closed to the person, in the sentence of the checklist or one of its own. */
function WhyNothingToDo({ entry, zone }: { entry: ChecklistStep; zone: string }) {
  if (entry.work.how !== 'NONE') return null;
  const words = closedInWords(entry.work.why);
  if (!words) return <WhyClosed entry={entry} zone={zone} />;

  return (
    <StepNote slot="step-closed" tone="muted">
      {words}
    </StepNote>
  );
}
