'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, MailCheck } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@oxneer/ui';

import { FormField } from '@/components/common/admin/FormField';

import type { InvitationAnswer as Answer } from '../_hooks/useInvitationAnswer';
import { codeDigitsOf, isInvitationCode } from '../_lib/invitation-answer';
import { DeclineInvitationForm } from './DeclineInvitationForm';

/**
 * How an invited person answers: "Accept invitation", with the code the page knows or the one
 * they type, and "Decline". The decline's dialog stands beside the code's form, not inside it:
 * a dialog passes its events to the component that rendered it, and would send the code.
 */
export function InvitationAnswer({ answer }: { answer: Answer }) {
  return (
    <div data-slot="invitation-answer" className="space-y-2">
      {answer.knownCode ? (
        <>
          {/* The code just refused was replaced by another: the record read since has the new one.
              Nothing is wrong that the person has to mend, so it is said as news. */}
          {answer.codeRefusal && (
            <p
              data-slot="invitation-sent-again"
              role="status"
              className="text-sm text-muted-foreground"
            >
              The auctioneer sent this invitation again a moment ago. Press “Accept invitation” once
              more.
            </p>
          )}
          <AcceptButton
            isAccepting={answer.isAccepting}
            onClick={() => answer.accept(answer.knownCode!)}
          />
        </>
      ) : (
        <AcceptWithTypedCode answer={answer} />
      )}
      {answer.declining && (
        <DeclineInADialog declining={answer.declining} isAccepting={answer.isAccepting} />
      )}
    </div>
  );
}

interface DeclineInADialogProps {
  declining: NonNullable<Answer['declining']>;
  isAccepting: boolean;
}

/**
 * "Decline" and the dialog it opens. The button is the dialog's trigger, so the keyboard is back
 * on it when the dialog is left.
 */
function DeclineInADialog({ declining, isAccepting }: DeclineInADialogProps) {
  const [isAskingWhy, setIsAskingWhy] = useState(false);

  const askWhy = () => {
    // What the backend said to an earlier try is not said again to someone who starts over.
    declining.forget();
    setIsAskingWhy(true);
  };
  const leave = () => {
    if (!declining.isDeclining) setIsAskingWhy(false);
  };

  return (
    <Dialog
      open={isAskingWhy && !declining.isDeclined}
      onOpenChange={(isOpen) => (isOpen ? askWhy() : leave())}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" className="w-full" disabled={isAccepting}>
          Decline
        </Button>
      </DialogTrigger>
      <DialogContent data-slot="decline-invitation-dialog" className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Decline this invitation?</DialogTitle>
          <DialogDescription>
            The auctioneer is told, with your reason, and this auction is no longer shown to you. To
            take part after all, they would have to invite you again.
          </DialogDescription>
        </DialogHeader>
        <DeclineInvitationForm
          onDecline={declining.decline}
          isDeclining={declining.isDeclining}
          refusal={declining.refusal}
          onCancel={leave}
        />
      </DialogContent>
    </Dialog>
  );
}

interface AcceptButtonProps {
  isAccepting: boolean;
  onClick?: () => void;
}

/** Sends the code's form where it stands in one (no `onClick`), else accepts at the click. */
function AcceptButton({ isAccepting, onClick }: AcceptButtonProps) {
  return (
    <Button
      type={onClick ? 'button' : 'submit'}
      size="lg"
      className="w-full"
      onClick={onClick}
      disabled={isAccepting}
    >
      {isAccepting ? <Loader2 className="animate-spin" aria-hidden /> : <MailCheck aria-hidden />}
      {isAccepting ? 'Accepting…' : 'Accept invitation'}
    </Button>
  );
}

/**
 * The code typed by hand: where the page knows none, or the backend called the known one wrong.
 * A refusal is said as what is wrong with the field until the person types again, and the field
 * takes the keyboard with the refused code selected, so the next code is typed or pasted over it.
 */
function AcceptWithTypedCode({ answer }: { answer: Answer }) {
  const [code, setCode] = useState('');
  const [wasTried, setWasTried] = useState(false);
  const [hasTypedSince, setHasTypedSince] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const isCode = isInvitationCode(code);

  const isRefused = answer.codeRefusal !== null && !answer.isAccepting;
  useEffect(() => {
    if (!isRefused) return;
    field.current?.focus();
    field.current?.select();
  }, [isRefused]);

  const type = (typed: string) => {
    setCode(codeDigitsOf(typed));
    setHasTypedSince(true);
  };
  const send = (event: React.FormEvent) => {
    event.preventDefault();
    setWasTried(!isCode);
    if (!isCode) return;
    setHasTypedSince(false);
    answer.accept(code);
  };

  const refusal = hasTypedSince ? null : answer.codeRefusal;
  const problem = wasTried && !isCode ? 'Type the 6 digits of the code.' : refusal;

  return (
    <form data-slot="invitation-code-form" onSubmit={send} noValidate className="space-y-3">
      <FormField
        id="invitation-code"
        label="Invitation code"
        value={code}
        onChange={type}
        inputMode="numeric"
        autoComplete="one-time-code"
        disabled={answer.isAccepting}
        inputClassName="font-mono tracking-widest"
        error={problem ?? undefined}
        hint="The 6-digit code of your invitation email."
        inputRef={field}
      />
      <AcceptButton isAccepting={answer.isAccepting} />
    </form>
  );
}
