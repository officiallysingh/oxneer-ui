import type { Auctioneer } from '@oxneer/api';

import { UserAvatar } from '@/components/common/admin/UserAvatar';

import { nameOfAuctioneer } from '../../../_lib/auction-display';

/** A user by picture, name, username and email: a named auctioneer, or one who can be named. */
export function PersonLine({ person }: { person: Auctioneer }) {
  // Someone the caller may not read is known by the username alone.
  const contact = [person.username, person.emailId].filter(Boolean).join(' · ');

  return (
    <span data-slot="person-line" className="flex min-w-0 flex-1 items-center gap-3">
      <UserAvatar
        pictureAddress={person.profilePictureUrl}
        firstName={person.firstName}
        lastName={person.lastName}
        username={person.username}
        size={32}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-foreground">
          {nameOfAuctioneer(person)}
        </span>
        <span className="block truncate text-xs text-muted-foreground" title={contact}>
          {contact}
        </span>
      </span>
    </span>
  );
}
