import type { Participant } from '@oxneer/api';

import { Pill } from '@/components/common/admin/Pill';
import { DateTime } from '@/components/common/DateTime';

import { invitationStatusOf } from '../../_lib/people';
import { INVITATION_LOOK } from '../../_lib/people-display';

/** Where the participant's invitation stands, and since when. */
export function InvitationStatus({ participant }: { participant: Participant }) {
  const status = invitationStatusOf(participant);
  if (!status) return <span className="text-muted-foreground">—</span>;

  const look = INVITATION_LOOK[status];
  const { statusChangedAt, expiresAt, count } = participant.invitation ?? {};
  return (
    <div data-slot="invitation-status" data-status={status} className="flex flex-col gap-1">
      <Pill tone={look.tone} className="self-start">
        {look.label}
      </Pill>
      <span className="whitespace-nowrap text-xs text-muted-foreground">
        since <DateTime value={statusChangedAt} />
      </span>
      {/* Only an invitation that waits for its answer can still be accepted; a notice has no expiry. */}
      {status === 'INVITED' && expiresAt && (
        <span className="whitespace-nowrap text-xs text-muted-foreground">
          accept by <DateTime value={expiresAt} />
        </span>
      )}
      {count != null && count > 1 && (
        <span className="text-xs text-muted-foreground">sent {count} times</span>
      )}
    </div>
  );
}
