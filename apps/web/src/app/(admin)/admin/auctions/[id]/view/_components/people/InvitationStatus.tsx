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
  const { statusChangedAt, expiresAt, count, comments } = participant.invitation ?? {};
  // The reason of a revoke, or what the invitee wrote when declining. Kept as typed (BF-30-08).
  const said = comments?.trim();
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
      {said && (
        <span
          data-slot="invitation-comment"
          title={said}
          className="line-clamp-2 max-w-64 text-xs text-foreground"
        >
          “{said}”
        </span>
      )}
      {count != null && count > 1 && (
        <span className="text-xs text-muted-foreground">sent {count} times</span>
      )}
    </div>
  );
}
