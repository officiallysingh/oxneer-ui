'use client';

import { ArrowRight } from 'lucide-react';
import { isApiProblem, type Auction, type OwnParticipant } from '@oxneer/api';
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
import type { StepWorkOnPage } from '../../_hooks/useStepWork';
import { givenAccountOf } from '../../_lib/bank-step';
import { nextToDo, type Checklist, type ChecklistStep } from '../../_lib/step-checklist';
import { kindInWords, STATE_IN_WORDS } from '../../_lib/step-progress';
import { closedInWords } from '../../_lib/step-words';
import { BankStep, SendBankStep } from './BankStep';
import { FormStep, SendFormStep } from './FormStep';
import { PaymentStep } from './PaymentStep';
import { bringIntoView, DoneByAuctioneer, DueTime, StepNote, WhyClosed } from './StepNotes';
import { AcceptTerms, TermsStep } from './TermsStep';

interface StepDialogProps {
  auction: Auction;
  /** The person's own record in the auction: what they gave it so far. */
  record: OwnParticipant | null;
  checklist: Checklist;
  /** The step to show as the checklist has it now, or null while the dialog is closed. */
  entry: ChecklistStep | null;
  files: AuctionFilesRead;
  /** Which step is open, the sending of it, and what is typed and not sent yet. */
  work: StepWorkOnPage;
}

/**
 * One step of the checklist, opened: what it asks, how far the person is with it, and its work.
 * Everyone can open a step to read it; only someone who takes part can do something in it. The
 * step is read from the checklist on every read of the record, so the dialog follows what the
 * auctioneer does meanwhile, and what the person just sent.
 */
export function StepDialog({ entry, ...rest }: StepDialogProps) {
  return (
    <Dialog open={entry !== null} onOpenChange={(isOpen) => !isOpen && rest.work.close()}>
      {entry && <OpenStep entry={entry} {...rest} />}
    </Dialog>
  );
}

type OpenStepProps = StepDialogProps & { entry: ChecklistStep };

function OpenStep(props: OpenStepProps) {
  const { auction, checklist, entry, work } = props;
  const { problem } = work;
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
          {stateWords && (
            // A status: sending the step changes it, and a screen reader then says what it became.
            <span role="status">
              <Pill tone={stateWords.tone}>{stateWords.text}</Pill>
            </span>
          )}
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
        {step.description && (
          <p data-slot="step-description" className="text-sm text-muted-foreground">
            {step.description}
          </p>
        )}
        <StepBody {...props} />
        <WhyNothingToDo entry={entry} zone={zone} />
        {problem !== null && problem !== undefined && !isRoutedProblem(problem) && (
          <div
            data-slot="step-problem"
            role="alert"
            // A refusal at a field takes the cursor there; any other is shown where it stands.
            ref={isAtFields(problem) ? undefined : bringIntoView}
          >
            <ErrorAlert message={problemInWords(problem)} />
          </div>
        )}
      </div>

      <DialogFooter className="shrink-0 gap-2 border-t border-border px-6 py-4">
        {/* While the step is sent the dialog stays: what the backend answers is said here. */}
        <Button variant="outline" onClick={work.close} disabled={work.isSending}>
          Back to the auction
        </Button>
        <StepAction {...props} />
        {leadsOn && next.step.id && (
          // While this step holds answers that are not sent, sending them is what the dialog asks.
          <Button
            variant={hasUnsentAnswers(props) ? 'outline' : 'default'}
            onClick={() => work.open(next.step.id!)}
            disabled={work.isSending}
          >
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

/** Whether the person typed answers to this step that they have not sent. */
function hasUnsentAnswers({ entry, work }: OpenStepProps): boolean {
  return work.drafts[entry.step.id ?? ''] !== undefined;
}

/** Whether the backend named the fields it refuses: the form then says each at its field. */
function isAtFields(problem: unknown): boolean {
  return isApiProblem(problem) && problem.violations.some((violation) => violation.field);
}

/** What a step shows and asks, by its kind. */
function StepBody({ auction, record, entry, files, work }: OpenStepProps) {
  const { step, kind } = entry;
  const stepId = step.id ?? '';

  switch (kind) {
    case 'TNC_FORM_STEP':
      return (
        <TermsStep
          entry={entry}
          documents={files.files.documents}
          place={files.place}
          zone={auction.settings.timeZone}
        />
      );
    case 'PARTICIPATION_FORM_STEP':
    case 'FORM_STEP':
      return (
        <FormStep
          auctionId={auction.id ?? ''}
          entry={entry}
          draft={work.drafts[stepId]}
          onDraft={(values) => work.setDraft(stepId, values)}
          onSubmit={(answers) => work.send({ id: stepId, type: kind, answers }, sendHowOf(entry))}
          isSending={work.isSending}
          problem={work.problem}
        />
      );
    case 'BANK_DETAIL_FORM_STEP':
      return (
        <BankStep
          entry={entry}
          given={givenAccountOf(record)}
          chosenId={chosenAccountId(work, stepId)}
          onChoose={(bankDetailId) => work.setDraft(stepId, { bankDetailId })}
          onSubmit={(bankDetailId) =>
            work.send({ id: stepId, type: kind, bankDetailId }, sendHowOf(entry))
          }
          isSending={work.isSending}
        />
      );
    case 'PRE_AUCTION_PAYMENT_STEP':
    case 'POST_AUCTION_PAYMENT_STEP':
      return <PaymentStep auction={auction} entry={entry} />;
    default:
      // A kind this page does not know.
      return (
        <p data-slot="step-not-here" className="text-sm text-muted-foreground">
          This step can’t be done on this page yet.
        </p>
      );
  }
}

/** The bank account the person chose in the step and has not sent yet. */
function chosenAccountId(work: StepWorkOnPage, stepId: string): string | undefined {
  const chosen = work.drafts[stepId]?.bankDetailId;
  return typeof chosen === 'string' ? chosen : undefined;
}

/** A step that was sent before is changed; any other is completed. */
function sendHowOf(entry: ChecklistStep): 'COMPLETE' | 'CHANGE' {
  return entry.work.how === 'CHANGE' ? 'CHANGE' : 'COMPLETE';
}

/**
 * The button that sends the step, by its kind, while the step can be sent. It stands in the
 * dialog's foot, which does not scroll away under a long step.
 */
function StepAction(props: OpenStepProps) {
  const { entry, work } = props;
  const { step, kind } = entry;
  if (!step.id) return null;
  const stepId = step.id;

  switch (kind) {
    case 'TNC_FORM_STEP':
      // Accepted terms cannot be changed: they are only ever sent once.
      if (entry.work.how !== 'COMPLETE') return null;
      return (
        <AcceptTerms
          onAccept={() => work.send({ id: stepId, type: kind }, 'COMPLETE')}
          isSending={work.isSending}
        />
      );
    case 'PARTICIPATION_FORM_STEP':
    case 'FORM_STEP':
      if (entry.work.how === 'NONE') return null;
      return (
        <SendFormStep
          auctionId={props.auction.id ?? ''}
          entry={entry}
          isSending={work.isSending}
          // A change with nothing changed is not sent: an approved form would go back to the
          // auctioneer for nothing.
          hasNothingToSave={entry.work.how === 'CHANGE' && !hasUnsentAnswers(props)}
        />
      );
    case 'BANK_DETAIL_FORM_STEP':
      if (entry.work.how === 'NONE') return null;
      return (
        <SendBankStep
          entry={entry}
          given={givenAccountOf(props.record)}
          chosenId={chosenAccountId(work, stepId)}
          isSending={work.isSending}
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
