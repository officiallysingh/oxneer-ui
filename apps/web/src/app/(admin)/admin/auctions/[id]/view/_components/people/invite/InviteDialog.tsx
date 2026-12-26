'use client';

import { Check, Loader2, Send } from 'lucide-react';
import { nameOf, type Auction } from '@oxneer/api';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@oxneer/ui';

import { FormField } from '@/components/common/admin/FormField';

import { useInviteForm } from '../../../_hooks/useInviteForm';
import { emailTyped, mobileProblemOf, type InviteWindow } from '../../../_lib/invite';
import { InviteeField } from './InviteeField';
import { InviteRefusalNotice } from './InviteRefusalNotice';
import { InviteWindowNote } from './InviteWindowNote';

interface InviteDialogProps {
  auction: Auction;
  window: InviteWindow;
  onClose: () => void;
}

const HOW_A_PRIVATE_AUCTION_INVITES =
  'Each person is emailed a 6-digit code with links to accept or decline. They need no account yet.';
const HOW_A_PUBLIC_AUCTION_INVITES =
  'Each person is emailed a notice of this auction and joins like anyone else. They need no account yet.';

/**
 * "Invite people": one person after another, a user found by the search or anyone by their
 * email. It stays open after an invitation is sent, for the next one.
 */
export function InviteDialog({ auction, window, onClose }: InviteDialogProps) {
  const invite = useInviteForm(auction.id);
  const isPrivate = nameOf(auction.accessibility) === 'PRIVATE';
  const hasClosed = invite.refusal?.kind === 'closed';
  // Sent a moment ago: the same press would be refused again, so the notice's own button is the way.
  const waitsForSendAnyway = invite.refusal?.kind === 'send-anyway';
  const invitesByEmail = !invite.form.picked && emailTyped(invite.form) !== null;
  const mobileProblem = invite.fieldProblems.mobileNo ?? mobileProblemOf(invite.form.mobileNo);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent data-slot="invite-dialog" className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">Invite people</DialogTitle>
          <DialogDescription>
            {isPrivate ? HOW_A_PRIVATE_AUCTION_INVITES : HOW_A_PUBLIC_AUCTION_INVITES}
          </DialogDescription>
        </DialogHeader>

        {/* min-w-0: a long username in one line must not widen the form past a phone's screen. */}
        <form
          className="min-w-0 space-y-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void invite.send();
          }}
        >
          <InviteWindowNote window={window} />

          <InviteeField
            form={invite.form}
            onChange={invite.change}
            error={invite.fieldProblems.whom}
            disabled={hasClosed}
          />

          {invitesByEmail && (
            <FormField
              id="invitee-mobile"
              label="Mobile number"
              optional
              value={invite.form.mobileNo}
              onChange={(mobileNo) => invite.change({ mobileNo })}
              prefix="+91"
              inputMode="numeric"
              maxLength={10}
              error={mobileProblem ?? undefined}
              hint="Kept with the invitation of someone who has no account yet."
            />
          )}

          {invite.refusal && (
            <InviteRefusalNotice
              refusal={invite.refusal}
              onSendAnyway={() => void invite.sendAnyway()}
              isSending={invite.isSending}
            />
          )}

          <InvitedJustNow people={invite.invited} />

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {invite.invited.length > 0 ? 'Done' : 'Cancel'}
            </Button>
            <Button
              type="submit"
              disabled={!invite.canSend || invite.isSending || hasClosed || waitsForSendAnyway}
            >
              {invite.isSending ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : (
                <Send aria-hidden />
              )}
              Send invitation
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Who was invited since the form was opened: the form empties after each, this stays. */
function InvitedJustNow({ people }: { people: string[] }) {
  if (people.length === 0) return null;

  return (
    <div className="space-y-1.5">
      <h3 className="text-[13px] font-medium text-foreground">Invited just now</h3>
      <ul aria-label="Invited just now" className="space-y-1">
        {people.map((who) => (
          <li key={who} className="flex items-center gap-2 text-sm text-muted-foreground">
            <Check className="h-4 w-4 shrink-0 text-success" aria-hidden />
            <span className="truncate">{who}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
