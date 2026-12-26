'use client';

import { useRef, useState } from 'react';
import { DECLINE_COMMENTS_MAX, DECLINE_COMMENTS_MIN } from '@oxneer/api';
import { Loader2 } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { TextareaField } from '@/components/common/admin/TextareaField';

import { declineReasonProblemOf } from '../_lib/decline-invitation';

interface DeclineInvitationFormProps {
  onDecline: (reason: string) => void;
  isDeclining: boolean;
  /** Why the backend refused the last try, in the page's words. */
  refusal: string | null;
  /** Where the form stands in a dialog: leaves it without declining. */
  onCancel?: () => void;
}

/**
 * The reason of a decline, and the button that declines. What is wrong with the reason is said
 * once the person has tried to send it, not while they still type.
 */
export function DeclineInvitationForm({
  onDecline,
  isDeclining,
  refusal,
  onCancel,
}: DeclineInvitationFormProps) {
  const [reason, setReason] = useState('');
  const [wasTried, setWasTried] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const problem = declineReasonProblemOf(reason);

  const send = (event: React.FormEvent) => {
    event.preventDefault();
    setWasTried(true);
    if (problem) return field.current?.focus();
    onDecline(reason.trim());
  };

  return (
    <form data-slot="decline-invitation-form" onSubmit={send} noValidate className="space-y-4">
      <TextareaField
        id="decline-reason"
        label="Why you decline"
        required
        rows={3}
        value={reason}
        onChange={setReason}
        maxLength={DECLINE_COMMENTS_MAX}
        disabled={isDeclining}
        error={wasTried ? (problem ?? undefined) : undefined}
        hint={`The auctioneer reads this. ${DECLINE_COMMENTS_MIN} to ${DECLINE_COMMENTS_MAX} characters.`}
        textareaRef={field}
      />
      {refusal && (
        <p data-slot="decline-refusal" role="alert" className="text-sm text-destructive">
          {refusal}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={isDeclining}>
            Keep the invitation
          </Button>
        )}
        <Button type="submit" variant="destructive" disabled={isDeclining}>
          {isDeclining && <Loader2 className="animate-spin" aria-hidden />}
          {isDeclining ? 'Declining…' : 'Decline invitation'}
        </Button>
      </div>
    </form>
  );
}
