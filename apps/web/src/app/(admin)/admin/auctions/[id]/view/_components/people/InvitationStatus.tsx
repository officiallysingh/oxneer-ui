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
  return (
    <div data-slot="invitation-status" data-status={status} className="flex flex-col gap-1">
      <Pill tone={look.tone} className="self-start">
        {look.label}
      </Pill>
      <span className="whitespace-nowrap text-xs text-muted-foreground">
        since <DateTime value={participant.invitation?.statusChangedAt} />
      </span>
    </div>
  );
}
