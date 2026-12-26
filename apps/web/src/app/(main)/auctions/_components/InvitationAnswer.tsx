'use client';

import { useState } from 'react';
import { Loader2, MailCheck } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@oxneer/ui';

import { FormField } from '@/components/common/admin/FormField';

import type { InvitationAnswer as Answer } from '../_hooks/useInvitationAnswer';
import { isInvitationCode } from '../_lib/invitation-answer';
import { DeclineInvitationForm } from './DeclineInvitationForm';

/**
 * How an invited person answers: "Accept invitation", with the code the page knows or the one
 * they type, and "Decline". The decline's dialog stands beside the code's form, not inside it:
 * a dialog passes its events to the component that rendered it, and would send the code.
 */
export function InvitationAnswer({ answer }: { answer: Answer }) {
  const [isAskingWhy, setIsAskingWhy] = useState(false);
  const { declining } = answer;

  return (
    <div data-slot="invitation-answer" className="space-y-2">
      {answer.knownCode ? (
        <>
          {/* The code just refused was replaced by another: the record read since has the new one. */}
          {answer.codeRefusal && (
            <p data-slot="invitation-sent-again" role="alert" className="text-sm text-destructive">
              This invitation was sent again meanwhile, with a new code that this page has now.
              Accept once more.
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
      {declining && (
        <Button
          variant="ghost"
          className="w-full"
          onClick={() => setIsAskingWhy(true)}
          disabled={answer.isAccepting}
        >
          Decline
        </Button>
      )}
      {declining && (
        <Dialog
          open={isAskingWhy && !declining.isDeclined}
          onOpenChange={(isOpen) => !isOpen && !declining.isDeclining && setIsAskingWhy(false)}
        >
          <DialogContent data-slot="decline-invitation-dialog" className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Decline this invitation?</DialogTitle>
              <DialogDescription>
                The auctioneer is told, with your reason, and this auction is no longer shown to
                you. To take part after all, they would have to invite you again.
              </DialogDescription>
            </DialogHeader>
            <DeclineInvitationForm
              onDecline={declining.decline}
              isDeclining={declining.isDeclining}
              refusal={declining.refusal}
              onCancel={() => setIsAskingWhy(false)}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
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

/** The code typed by hand: where the page knows none, or the backend called the known one wrong. */
function AcceptWithTypedCode({ answer }: { answer: Answer }) {
  const [code, setCode] = useState('');
  const [wasTried, setWasTried] = useState(false);
  const isCode = isInvitationCode(code.trim());

  const send = (event: React.FormEvent) => {
    event.preventDefault();
    setWasTried(true);
    if (isCode) answer.accept(code.trim());
  };

  return (
    <form data-slot="invitation-code-form" onSubmit={send} noValidate className="space-y-3">
      {answer.codeRefusal && (
        <p data-slot="invitation-code-refused" role="alert" className="text-sm text-destructive">
          {answer.codeRefusal}
        </p>
      )}
      <FormField
        id="invitation-code"
        label="Invitation code"
        value={code}
        onChange={setCode}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        disabled={answer.isAccepting}
        inputClassName="font-mono tracking-widest"
        error={wasTried && !isCode ? 'Type the 6 digits of the code.' : undefined}
        hint="The 6-digit code of your invitation email."
      />
      <AcceptButton isAccepting={answer.isAccepting} />
    </form>
  );
}
