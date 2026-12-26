'use client';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';

import type { ParticipantActions } from '../../_hooks/useParticipantActions';
import { removalWarningOf } from '../../_lib/participant-actions';
import { displayNameOf } from '../../_lib/people';
import { RevokeParticipationDialog } from './RevokeParticipationDialog';

/** What each action of a participant asks before it is done. */
export function ParticipantActionDialogs({ actions }: { actions: ParticipantActions }) {
  const { askedAbout } = actions;
  if (!askedAbout) return null;

  const { participant } = askedAbout;
  const who = displayNameOf(participant);

  if (askedAbout.action === 'cancelInvitation') {
    return (
      <ConfirmDialog
        open
        title={`Cancel the invitation to ${who}?`}
        description="The code in their email will stop working, and they no longer see this auction. They are not told. You can invite them again."
        confirmLabel="Cancel invitation"
        cancelLabel="Keep invitation"
        onConfirm={() => void actions.cancelInvitation()}
        onCancel={actions.close}
      />
    );
  }
  if (askedAbout.action === 'remove') {
    return (
      <ConfirmDialog
        open
        title={`Remove ${who} from this auction?`}
        description={removalWarningOf(participant)}
        confirmLabel="Remove"
        onConfirm={() => void actions.remove()}
        onCancel={actions.close}
      />
    );
  }
  if (askedAbout.action === 'sendAnyway') {
    return (
      <ConfirmDialog
        open
        tone="default"
        title={`Send it to ${who} anyway?`}
        description={askedAbout.why}
        confirmLabel="Send anyway"
        onConfirm={() => void actions.sendAnyway()}
        onCancel={actions.close}
      />
    );
  }
  return (
    <RevokeParticipationDialog
      key={participant.id}
      participant={participant}
      reasonRefusal={actions.reasonRefusal}
      onClose={actions.close}
      onConfirm={actions.revoke}
    />
  );
}
