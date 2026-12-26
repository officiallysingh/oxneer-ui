import type { Participant } from '@oxneer/api';

import { Pill } from '@/components/common/admin/Pill';
import { UserAvatar } from '@/components/common/admin/UserAvatar';

import { displayNameOf } from '../../_lib/people';
import { initialsSourceOf } from '../../_lib/people-display';

/**
 * Who the participant is: picture, name, the alias the others see them under, and the username.
 * Someone invited who has no account yet is "Not registered"; an account deleted since says so.
 */
export function ParticipantIdentity({ participant }: { participant: Participant }) {
  const name = displayNameOf(participant);
  const initials = initialsSourceOf(name);

  return (
    <div data-slot="participant-identity" className="flex min-w-0 items-center gap-2.5">
      <UserAvatar
        pictureAddress={participant.profilePictureUrl}
        firstName={initials.first}
        lastName={initials.last}
        size={36}
      />
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold text-foreground">{name}</div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted-foreground">
          {participant.username && <span className="truncate">@{participant.username}</span>}
          {participant.alias && <span className="truncate">shown as {participant.alias}</span>}
          {participant.existingUser === false && <Pill tone="outline">Not registered</Pill>}
          {participant.userDeleted && <Pill tone="destructive">Account deleted</Pill>}
        </div>
      </div>
    </div>
  );
}
